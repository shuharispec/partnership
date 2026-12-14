using FluentValidation;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Partnership.Domain.Treasury;

namespace Partnership.Application.Treasury.Commands.WriteOffTreasuryLot;

public sealed record WriteOffTreasuryLotCommand(
    Guid LotId,
    long Quantity,
    string Reason,
    Guid? ActorUserId = null,
    string? ActorEmail = null);

public sealed class WriteOffTreasuryLotCommandValidator : AbstractValidator<WriteOffTreasuryLotCommand>
{
    public WriteOffTreasuryLotCommandValidator()
    {
        RuleFor(x => x.LotId)
            .NotEmpty()
            .WithErrorCode("treasury.lot_id_required");

        RuleFor(x => x.Quantity)
            .GreaterThan(0)
            .WithErrorCode("treasury.write_off_quantity_invalid")
            .WithMessage("Write-off quantity must be greater than zero.");

        RuleFor(x => x.Reason)
            .NotEmpty()
            .WithErrorCode("treasury.write_off_reason_required")
            .MinimumLength(QuotaLot.MinWriteOffReasonLength)
            .WithErrorCode("treasury.write_off_reason_too_short")
            .MaximumLength(QuotaLot.MaxWriteOffReasonLength)
            .WithErrorCode("treasury.write_off_reason_too_long");
    }
}

public sealed class WriteOffTreasuryLotCommandHandler(
    ITreasuryRepository repository,
    ICapTableLedgerRepository ledgerRepository,
    IValidator<WriteOffTreasuryLotCommand> validator)
    : ICommandHandler<WriteOffTreasuryLotCommand, QuotaLotDto>
{
    public async Task<QuotaLotDto> HandleAsync(
        WriteOffTreasuryLotCommand command,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(command, cancellationToken);

        var lot = await repository.GetLotByIdAsync(command.LotId, cancellationToken)
            ?? throw new DomainException("quotalot.not_found", $"Quota lot '{command.LotId}' was not found.");

        var lotReserved = await repository.GetLotReservedByCampaignsAsync(lot.Id, cancellationToken);
        var lotFree = Math.Max(0L, lot.AvailableQuotas - lotReserved);
        if (command.Quantity > lotFree)
        {
            throw new DomainException(
                "quotalot.reserved_by_campaign",
                $"Cannot write off {command.Quantity} quotas because {lotReserved} quotas in this lot are reserved by bound campaigns (free: {lotFree}).");
        }

        var totalTreasuryAvailable = await repository.GetTotalTreasuryAvailableAsync(cancellationToken);
        var reservedByCampaigns = await repository.GetReservedByActiveCampaignsAsync(cancellationToken);
        var unreservedTreasury = Math.Max(0L, totalTreasuryAvailable - reservedByCampaigns);

        if (command.Quantity > unreservedTreasury)
        {
            throw new DomainException(
                "treasury.reserved_by_active_campaigns",
                $"Cannot write off {command.Quantity} quotas because only {unreservedTreasury} unreserved Treasury quotas remain outside active campaigns.");
        }

        var now = DateTimeOffset.UtcNow;
        lot.WriteOff(command.Quantity, command.Reason, now);

        var equity = await repository.GetOrCreateCompanyEquityAsync(now, cancellationToken);
        var totalAuthorizedBefore = equity.TotalAuthorized;
        var distributedBefore = await ledgerRepository.GetCurrentDistributedQuotasAsync(cancellationToken);
        var actorName = await ledgerRepository.ResolveActorDisplayNameAsync(
            command.ActorUserId,
            command.ActorEmail,
            cancellationToken);

        equity.ApplyDelta(-command.Quantity, now);

        var ledgerEntry = CapTableLedgerEntry.CreateWriteOff(
            sourceLotId: lot.Id,
            quantity: command.Quantity,
            unitValue: lot.UnitAccountingValue,
            actorUserId: command.ActorUserId,
            actorDisplayName: actorName,
            totalAuthorizedBefore: totalAuthorizedBefore,
            distributedBefore: distributedBefore,
            reason: command.Reason,
            occurredAt: now);

        await ledgerRepository.AddAsync(ledgerEntry, cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        return new QuotaLotDto(
            lot.Id,
            lot.OwnerType.ToString(),
            lot.PartnerId,
            PartnerName: null,
            lot.TotalQuotas,
            lot.AvailableQuotas,
            lot.LockedQuotas,
            lot.InNegotiationQuotas,
            lot.UnitAccountingValue,
            lot.AcquisitionDate,
            lot.Origin.ToString(),
            lot.Status.ToString(),
            lot.Notes,
            lot.CreatedAt,
            lot.UpdatedAt);
    }
}
