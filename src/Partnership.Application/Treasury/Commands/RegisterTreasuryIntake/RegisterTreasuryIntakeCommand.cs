using FluentValidation;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.CapTable;
using Partnership.Domain.Treasury;

namespace Partnership.Application.Treasury.Commands.RegisterTreasuryIntake;

public sealed record RegisterTreasuryIntakeCommand(
    long TotalQuotas,
    decimal UnitAccountingValue,
    DateOnly AcquisitionDate,
    QuotaLotOrigin Origin,
    string? Notes,
    Guid? ActorUserId = null,
    string? ActorEmail = null);

public sealed class RegisterTreasuryIntakeCommandValidator : AbstractValidator<RegisterTreasuryIntakeCommand>
{
    public RegisterTreasuryIntakeCommandValidator()
    {
        RuleFor(x => x.TotalQuotas)
            .GreaterThan(0)
            .WithErrorCode("treasury.total_quotas_invalid")
            .WithMessage("Total quotas must be greater than zero.");

        RuleFor(x => x.UnitAccountingValue)
            .GreaterThanOrEqualTo(0)
            .WithErrorCode("treasury.unit_value_invalid")
            .WithMessage("Unit accounting value cannot be negative.");

        RuleFor(x => x.Origin)
            .IsInEnum()
            .WithErrorCode("treasury.origin_invalid")
            .WithMessage("Invalid quota lot origin.");

        RuleFor(x => x.AcquisitionDate)
            .Must(d => d <= DateOnly.FromDateTime(DateTimeOffset.UtcNow.UtcDateTime))
            .WithErrorCode("treasury.acquisition_date_future")
            .WithMessage("Acquisition date cannot be in the future.");

        RuleFor(x => x.Notes)
            .MaximumLength(1000)
            .WithErrorCode("treasury.notes_too_long");
    }
}

public sealed class RegisterTreasuryIntakeCommandHandler(
    ITreasuryRepository repository,
    ICapTableLedgerRepository ledgerRepository,
    IValidator<RegisterTreasuryIntakeCommand> validator)
    : ICommandHandler<RegisterTreasuryIntakeCommand, QuotaLotDto>
{
    public async Task<QuotaLotDto> HandleAsync(
        RegisterTreasuryIntakeCommand command,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(command, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var lot = QuotaLot.CreateTreasuryIntake(
            command.TotalQuotas,
            command.UnitAccountingValue,
            command.AcquisitionDate,
            command.Origin,
            command.Notes,
            now);

        var equity = await repository.GetOrCreateCompanyEquityAsync(now, cancellationToken);
        var totalAuthorizedBefore = equity.TotalAuthorized;
        var distributedBefore = await ledgerRepository.GetCurrentDistributedQuotasAsync(cancellationToken);
        var actorName = await ledgerRepository.ResolveActorDisplayNameAsync(
            command.ActorUserId,
            command.ActorEmail,
            cancellationToken);

        equity.ApplyDelta(command.TotalQuotas, now);

        var ledgerEntry = CapTableLedgerEntry.CreateIntake(
            targetLotId: lot.Id,
            quantity: command.TotalQuotas,
            unitValue: command.UnitAccountingValue,
            effectiveDate: command.AcquisitionDate,
            actorUserId: command.ActorUserId,
            actorDisplayName: actorName,
            totalAuthorizedBefore: totalAuthorizedBefore,
            distributedBefore: distributedBefore,
            notes: command.Notes,
            occurredAt: now);

        await repository.AddLotAsync(lot, cancellationToken);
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
