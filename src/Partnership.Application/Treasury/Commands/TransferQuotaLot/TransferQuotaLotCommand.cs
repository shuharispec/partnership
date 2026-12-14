using FluentValidation;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Partnership.Domain.Treasury;

namespace Partnership.Application.Treasury.Commands.TransferQuotaLot;

public sealed record TransferQuotaLotCommand(
    Guid LotId,
    long Quantity,
    string TargetOwnerType,
    Guid? TargetPartnerId,
    string Reason,
    Guid? ActorUserId = null,
    string? ActorEmail = null);

public sealed class TransferQuotaLotCommandValidator : AbstractValidator<TransferQuotaLotCommand>
{
    public TransferQuotaLotCommandValidator()
    {
        RuleFor(x => x.LotId)
            .NotEmpty()
            .WithErrorCode("treasury.lot_id_required");

        RuleFor(x => x.Quantity)
            .GreaterThan(0)
            .WithErrorCode("treasury.transfer_quantity_invalid")
            .WithMessage("Transfer quantity must be greater than zero.");

        RuleFor(x => x.TargetOwnerType)
            .NotEmpty()
            .WithErrorCode("treasury.target_owner_type_required")
            .Must(v => Enum.TryParse<QuotaLotOwnerType>(v, ignoreCase: true, out _))
            .WithErrorCode("treasury.target_owner_type_invalid")
            .WithMessage("TargetOwnerType must be 'Treasury' or 'Partner'.");

        RuleFor(x => x.TargetPartnerId)
            .NotEmpty()
            .When(x => string.Equals(x.TargetOwnerType, nameof(QuotaLotOwnerType.Partner), StringComparison.OrdinalIgnoreCase))
            .WithErrorCode("treasury.target_partner_required")
            .WithMessage("TargetPartnerId is required when transferring to a Partner.");

        RuleFor(x => x.TargetPartnerId)
            .Empty()
            .When(x => string.Equals(x.TargetOwnerType, nameof(QuotaLotOwnerType.Treasury), StringComparison.OrdinalIgnoreCase))
            .WithErrorCode("treasury.target_partner_must_be_empty")
            .WithMessage("TargetPartnerId must be null when transferring to Treasury.");

        RuleFor(x => x.Reason)
            .NotEmpty()
            .WithErrorCode("treasury.transfer_reason_required")
            .Must(r => !string.IsNullOrWhiteSpace(r) && r.Trim().Length >= QuotaLot.MinTransferReasonLength)
            .WithErrorCode("treasury.transfer_reason_too_short")
            .WithMessage($"Transfer justification must be at least {QuotaLot.MinTransferReasonLength} characters.")
            .Must(r => string.IsNullOrWhiteSpace(r) || r.Trim().Length <= QuotaLot.MaxTransferReasonLength)
            .WithErrorCode("treasury.transfer_reason_too_long")
            .WithMessage($"Transfer justification must not exceed {QuotaLot.MaxTransferReasonLength} characters.");
    }
}

public sealed class TransferQuotaLotCommandHandler(
    ITreasuryRepository repository,
    ICapTableLedgerRepository ledgerRepository,
    IValidator<TransferQuotaLotCommand> validator)
    : ICommandHandler<TransferQuotaLotCommand, LotTransferResultDto>
{
    public async Task<LotTransferResultDto> HandleAsync(
        TransferQuotaLotCommand command,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(command, cancellationToken);

        var targetOwnerType = Enum.Parse<QuotaLotOwnerType>(command.TargetOwnerType, ignoreCase: true);
        var normalizedTargetPartnerId = targetOwnerType == QuotaLotOwnerType.Partner ? command.TargetPartnerId : null;

        var lot = await repository.GetLotByIdAsync(command.LotId, cancellationToken)
            ?? throw new ResourceNotFoundException("quotalot.not_found", $"Quota lot '{command.LotId}' was not found.");

        if (lot.OwnerType == QuotaLotOwnerType.Treasury)
        {
            var lotReserved = await repository.GetLotReservedByCampaignsAsync(lot.Id, cancellationToken);
            var lotFree = Math.Max(0L, lot.AvailableQuotas - lotReserved);
            if (command.Quantity > lotFree)
            {
                throw new DomainException(
                    "quotalot.reserved_by_campaign",
                    $"Cannot transfer {command.Quantity} quotas because {lotReserved} quotas in this lot are reserved by bound campaigns (free: {lotFree}).");
            }
        }

        string? sourcePartnerName = null;
        if (lot.OwnerType == QuotaLotOwnerType.Partner && lot.PartnerId.HasValue)
        {
            var sourceInfo = await repository.GetPartnerHolderInfoAsync(lot.PartnerId.Value, cancellationToken);
            sourcePartnerName = sourceInfo?.DisplayName ?? "Partner";
        }

        string? targetPartnerName = null;
        if (targetOwnerType == QuotaLotOwnerType.Partner && normalizedTargetPartnerId.HasValue)
        {
            var targetInfo = await repository.GetPartnerHolderInfoAsync(normalizedTargetPartnerId.Value, cancellationToken)
                ?? throw new ResourceNotFoundException("partner.not_found", $"Target partner '{normalizedTargetPartnerId}' was not found.");

            if (!targetInfo.IsActive)
            {
                throw new DomainException("partner.not_active", $"Target partner '{targetInfo.DisplayName}' is not active.");
            }

            targetPartnerName = targetInfo.DisplayName;
        }

        if (lot.OwnerType == QuotaLotOwnerType.Treasury)
        {
            var totalTreasuryAvailable = await repository.GetTotalTreasuryAvailableAsync(cancellationToken);
            var reservedByCampaigns = await repository.GetReservedByActiveCampaignsAsync(cancellationToken);
            var unreservedTreasury = Math.Max(0L, totalTreasuryAvailable - reservedByCampaigns);

            if (command.Quantity > unreservedTreasury)
            {
                throw new DomainException(
                    "treasury.reserved_by_active_campaigns",
                    $"Cannot transfer {command.Quantity} quotas because only {unreservedTreasury} unreserved Treasury quotas remain outside active campaigns.");
            }
        }

        var now = DateTimeOffset.UtcNow;
        var sourceOwnerTypeBefore = lot.OwnerType;
        var sourcePartnerIdBefore = lot.PartnerId;

        var fromLabel = sourceOwnerTypeBefore == QuotaLotOwnerType.Treasury ? "Treasury" : (sourcePartnerName ?? "Partner");
        var toLabel = targetOwnerType == QuotaLotOwnerType.Treasury ? "Treasury" : (targetPartnerName ?? "Partner");

        var totalAuthorizedBefore = await ledgerRepository.GetCurrentTotalAuthorizedAsync(cancellationToken);
        var distributedBefore = await ledgerRepository.GetCurrentDistributedQuotasAsync(cancellationToken);
        var actorName = await ledgerRepository.ResolveActorDisplayNameAsync(
            command.ActorUserId,
            command.ActorEmail,
            cancellationToken);

        QuotaLot targetLot;
        CapTableLedgerEventType eventType;
        if (command.Quantity == lot.TotalQuotas)
        {
            lot.TransferFull(targetOwnerType, normalizedTargetPartnerId, fromLabel, toLabel, command.Reason, now);
            targetLot = lot;
            eventType = CapTableLedgerEventType.Transfer;
        }
        else
        {
            targetLot = lot.Split(command.Quantity, targetOwnerType, normalizedTargetPartnerId, toLabel, command.Reason, now);
            await repository.AddLotAsync(targetLot, cancellationToken);
            eventType = CapTableLedgerEventType.Split;
        }

        // Sync CapTableEntry balances
        if (sourceOwnerTypeBefore == QuotaLotOwnerType.Partner && sourcePartnerIdBefore.HasValue)
        {
            await repository.ApplyCapTableDeltaAsync(sourcePartnerIdBefore.Value, -command.Quantity, now, cancellationToken);
        }

        if (targetOwnerType == QuotaLotOwnerType.Partner && normalizedTargetPartnerId.HasValue)
        {
            await repository.ApplyCapTableDeltaAsync(normalizedTargetPartnerId.Value, command.Quantity, now, cancellationToken);
        }

        var distributedDelta = (sourceOwnerTypeBefore, targetOwnerType) switch
        {
            (QuotaLotOwnerType.Treasury, QuotaLotOwnerType.Partner) => command.Quantity,
            (QuotaLotOwnerType.Partner, QuotaLotOwnerType.Treasury) => -command.Quantity,
            _ => 0L
        };

        var ledgerPartnerId = targetOwnerType == QuotaLotOwnerType.Partner
            ? normalizedTargetPartnerId
            : sourcePartnerIdBefore;

        var ledgerNotes = $"{fromLabel} -> {toLabel}: {command.Reason.Trim()}";

        var ledgerEntry = CapTableLedgerEntry.CreateLotTransfer(
            eventType: eventType,
            sourceLotId: lot.Id,
            targetLotId: targetLot.Id,
            partnerId: ledgerPartnerId,
            quantity: command.Quantity,
            unitValue: lot.UnitAccountingValue,
            distributedDelta: distributedDelta,
            actorUserId: command.ActorUserId,
            actorDisplayName: actorName,
            totalAuthorizedBefore: totalAuthorizedBefore,
            distributedBefore: distributedBefore,
            notes: ledgerNotes,
            occurredAt: now);

        await ledgerRepository.AddAsync(ledgerEntry, cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        var sourceDto = ToDto(
            lot,
            lot.OwnerType == QuotaLotOwnerType.Partner
                ? (eventType == CapTableLedgerEventType.Transfer ? targetPartnerName : sourcePartnerName)
                : null);

        var targetDto = eventType == CapTableLedgerEventType.Transfer
            ? sourceDto
            : ToDto(targetLot, targetPartnerName);

        return new LotTransferResultDto(sourceDto, targetDto, eventType.ToString(), ledgerEntry.Id);
    }

    private static QuotaLotDto ToDto(QuotaLot lot, string? partnerName) => new(
        lot.Id,
        lot.OwnerType.ToString(),
        lot.PartnerId,
        partnerName,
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
        lot.UpdatedAt,
        lot.ParentLotId);
}
