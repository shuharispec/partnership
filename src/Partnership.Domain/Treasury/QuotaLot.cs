using Partnership.Domain.Common;

namespace Partnership.Domain.Treasury;

public enum QuotaLotOwnerType
{
    Treasury = 1,
    Partner = 2
}

public enum QuotaLotOrigin
{
    Founding = 1,
    CapitalIncrease = 2,
    Buyback = 3,
    Adjustment = 4,
    Other = 5
}

public enum QuotaLotStatus
{
    Active = 1,
    Exhausted = 2,
    Cancelled = 3
}

public sealed class QuotaLot : Entity
{
    public const int MinWriteOffReasonLength = 5;
    public const int MaxWriteOffReasonLength = 500;
    public const int MinTransferReasonLength = 5;
    public const int MaxTransferReasonLength = 500;

    public QuotaLotOwnerType OwnerType { get; private set; }
    public Guid? PartnerId { get; private set; }
    public Guid? ParentLotId { get; private set; }
    public long TotalQuotas { get; private set; }
    public long AvailableQuotas { get; private set; }
    public long LockedQuotas { get; private set; }
    public long InNegotiationQuotas { get; private set; }
    public decimal UnitAccountingValue { get; private set; }
    public DateOnly AcquisitionDate { get; private set; }
    public QuotaLotOrigin Origin { get; private set; }
    public QuotaLotStatus Status { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public uint RowVersion { get; private set; }

    private QuotaLot()
    {
    }

    private QuotaLot(
        Guid id,
        QuotaLotOwnerType ownerType,
        Guid? partnerId,
        long totalQuotas,
        long availableQuotas,
        long lockedQuotas,
        long inNegotiationQuotas,
        decimal unitAccountingValue,
        DateOnly acquisitionDate,
        QuotaLotOrigin origin,
        QuotaLotStatus status,
        string? notes,
        DateTimeOffset utcNow,
        Guid? parentLotId = null)
    {
        Id = id;
        OwnerType = ownerType;
        PartnerId = partnerId;
        ParentLotId = parentLotId;
        TotalQuotas = totalQuotas;
        AvailableQuotas = availableQuotas;
        LockedQuotas = lockedQuotas;
        InNegotiationQuotas = inNegotiationQuotas;
        UnitAccountingValue = unitAccountingValue;
        AcquisitionDate = acquisitionDate;
        Origin = origin;
        Status = status;
        Notes = notes;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static QuotaLot CreateTreasuryIntake(
        long totalQuotas,
        decimal unitAccountingValue,
        DateOnly acquisitionDate,
        QuotaLotOrigin origin,
        string? notes,
        DateTimeOffset utcNow,
        Guid? id = null)
    {
        if (totalQuotas <= 0)
        {
            throw new DomainException("quotalot.invalid_total", "Intake total quotas must be greater than zero.");
        }

        if (unitAccountingValue < 0)
        {
            throw new DomainException("quotalot.invalid_unit_value", "Unit accounting value cannot be negative.");
        }

        if (!Enum.IsDefined(origin))
        {
            throw new DomainException("quotalot.invalid_origin", "Invalid quota lot origin.");
        }

        if (acquisitionDate > DateOnly.FromDateTime(utcNow.UtcDateTime))
        {
            throw new DomainException("quotalot.future_acquisition_date", "Acquisition date cannot be in the future.");
        }

        var normalizedNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

        return new QuotaLot(
            id ?? Guid.NewGuid(),
            QuotaLotOwnerType.Treasury,
            partnerId: null,
            totalQuotas,
            availableQuotas: totalQuotas,
            lockedQuotas: 0,
            inNegotiationQuotas: 0,
            unitAccountingValue,
            acquisitionDate,
            origin,
            QuotaLotStatus.Active,
            normalizedNotes,
            utcNow);
    }

    public static QuotaLot CreatePartnerLot(
        Guid partnerId,
        long totalQuotas,
        decimal unitAccountingValue,
        DateOnly acquisitionDate,
        QuotaLotOrigin origin,
        string? notes,
        DateTimeOffset utcNow,
        long lockedQuotas = 0,
        Guid? id = null)
    {
        if (partnerId == Guid.Empty)
        {
            throw new DomainException("quotalot.partner_empty", "Partner Id must not be empty.");
        }

        if (totalQuotas <= 0)
        {
            throw new DomainException("quotalot.invalid_total", "Partner lot total quotas must be greater than zero.");
        }

        if (lockedQuotas < 0 || lockedQuotas > totalQuotas)
        {
            throw new DomainException("quotalot.invalid_locked_quotas", "Locked quotas must be between 0 and total quotas.");
        }

        if (unitAccountingValue < 0)
        {
            throw new DomainException("quotalot.invalid_unit_value", "Unit accounting value cannot be negative.");
        }

        if (!Enum.IsDefined(origin))
        {
            throw new DomainException("quotalot.invalid_origin", "Invalid quota lot origin.");
        }

        var normalizedNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

        return new QuotaLot(
            id ?? Guid.NewGuid(),
            QuotaLotOwnerType.Partner,
            partnerId,
            totalQuotas,
            availableQuotas: totalQuotas - lockedQuotas,
            lockedQuotas,
            inNegotiationQuotas: 0,
            unitAccountingValue,
            acquisitionDate,
            origin,
            QuotaLotStatus.Active,
            normalizedNotes,
            utcNow);
    }

    public void WriteOff(long quantity, string reason, DateTimeOffset utcNow)
    {
        if (OwnerType != QuotaLotOwnerType.Treasury)
        {
            throw new DomainException("quotalot.not_treasury_lot", "Write-off is only permitted on Treasury-owned quota lots.");
        }

        if (Status != QuotaLotStatus.Active)
        {
            throw new DomainException("quotalot.not_active", "Write-off is only permitted on Active quota lots.");
        }

        if (quantity <= 0)
        {
            throw new DomainException("quotalot.invalid_write_off_quantity", "Write-off quantity must be greater than zero.");
        }

        if (quantity > AvailableQuotas)
        {
            throw new DomainException(
                "quotalot.insufficient_available",
                $"Cannot write off {quantity} quotas because only {AvailableQuotas} quotas are available in this lot.");
        }

        var trimmedReason = reason?.Trim() ?? string.Empty;
        if (trimmedReason.Length < MinWriteOffReasonLength || trimmedReason.Length > MaxWriteOffReasonLength)
        {
            throw new DomainException(
                "quotalot.invalid_write_off_reason",
                $"Write-off justification must be between {MinWriteOffReasonLength} and {MaxWriteOffReasonLength} characters.");
        }

        AvailableQuotas -= quantity;
        TotalQuotas -= quantity;

        var entry = $"[{utcNow.UtcDateTime:O}] Write-off -{quantity}: {trimmedReason}";
        Notes = string.IsNullOrWhiteSpace(Notes) ? entry : $"{Notes}\n{entry}";

        if (TotalQuotas == 0)
        {
            Status = QuotaLotStatus.Cancelled;
        }

        UpdatedAt = utcNow;
    }

    public void TransferFull(
        QuotaLotOwnerType targetOwnerType,
        Guid? targetPartnerId,
        string fromHolderLabel,
        string toHolderLabel,
        string reason,
        DateTimeOffset utcNow)
    {
        ValidateTransferGuards(TotalQuotas, targetOwnerType, targetPartnerId, reason, out var trimmedReason);

        if (AvailableQuotas != TotalQuotas)
        {
            throw new DomainException(
                "quotalot.insufficient_available",
                $"Cannot execute full transfer of {TotalQuotas} quotas because only {AvailableQuotas} quotas are available.");
        }

        OwnerType = targetOwnerType;
        PartnerId = targetOwnerType == QuotaLotOwnerType.Partner ? targetPartnerId : null;

        var entry = $"[{utcNow.UtcDateTime:O}] Transfer {TotalQuotas} {fromHolderLabel} -> {toHolderLabel}: {trimmedReason}";
        Notes = string.IsNullOrWhiteSpace(Notes) ? entry : $"{Notes}\n{entry}";
        UpdatedAt = utcNow;
    }

    public QuotaLot Split(
        long quantity,
        QuotaLotOwnerType targetOwnerType,
        Guid? targetPartnerId,
        string toHolderLabel,
        string reason,
        DateTimeOffset utcNow,
        Guid? childId = null)
    {
        ValidateTransferGuards(quantity, targetOwnerType, targetPartnerId, reason, out var trimmedReason);

        if (quantity == TotalQuotas)
        {
            throw new DomainException(
                "quotalot.invalid_split_quantity",
                "Split quantity must be strictly less than total quotas; use full transfer instead.");
        }

        var newChildId = childId ?? Guid.NewGuid();

        AvailableQuotas -= quantity;
        TotalQuotas -= quantity;

        var sourceEntry = $"[{utcNow.UtcDateTime:O}] Split -{quantity} -> child {newChildId} ({toHolderLabel}): {trimmedReason}";
        Notes = string.IsNullOrWhiteSpace(Notes) ? sourceEntry : $"{Notes}\n{sourceEntry}";
        UpdatedAt = utcNow;

        var childNotes = $"[{utcNow.UtcDateTime:O}] Split from {Id}: {trimmedReason}";

        return new QuotaLot(
            newChildId,
            targetOwnerType,
            targetOwnerType == QuotaLotOwnerType.Partner ? targetPartnerId : null,
            totalQuotas: quantity,
            availableQuotas: quantity,
            lockedQuotas: 0,
            inNegotiationQuotas: 0,
            unitAccountingValue: UnitAccountingValue,
            acquisitionDate: AcquisitionDate,
            origin: Origin,
            status: QuotaLotStatus.Active,
            notes: childNotes,
            utcNow: utcNow,
            parentLotId: Id);
    }

    public QuotaLot SettleToPartner(
        long quantity,
        Guid partnerId,
        decimal unitAccountingValue,
        DateOnly acquisitionDate,
        string note,
        DateTimeOffset utcNow,
        Guid? childId = null,
        QuotaLotOrigin? overrideOrigin = null)
    {
        if (OwnerType != QuotaLotOwnerType.Treasury)
        {
            throw new DomainException("quotalot.not_treasury_lot", "Settlement is only permitted from Treasury-owned quota lots.");
        }

        if (Status != QuotaLotStatus.Active)
        {
            throw new DomainException("quotalot.not_active", "Settlement is only permitted from Active quota lots.");
        }

        if (partnerId == Guid.Empty)
        {
            throw new DomainException("quotalot.partner_empty", "Target partner Id is required for settlement.");
        }

        if (quantity <= 0)
        {
            throw new DomainException("quotalot.invalid_settlement_quantity", "Settlement quantity must be greater than zero.");
        }

        if (quantity > AvailableQuotas)
        {
            throw new DomainException(
                "quotalot.insufficient_available",
                $"Cannot settle {quantity} quotas because only {AvailableQuotas} quotas are available in this lot.");
        }

        if (unitAccountingValue < 0)
        {
            throw new DomainException("quotalot.invalid_unit_value", "Unit accounting value cannot be negative.");
        }

        var newChildId = childId ?? Guid.NewGuid();
        var trimmedNote = string.IsNullOrWhiteSpace(note) ? "Adhesion settlement" : note.Trim();

        AvailableQuotas -= quantity;
        TotalQuotas -= quantity;

        if (TotalQuotas == 0)
        {
            Status = QuotaLotStatus.Exhausted;
        }

        var sourceEntry = $"[{utcNow.UtcDateTime:O}] Settled -{quantity} -> child {newChildId}: {trimmedNote}";
        Notes = string.IsNullOrWhiteSpace(Notes) ? sourceEntry : $"{Notes}\n{sourceEntry}";
        UpdatedAt = utcNow;

        var childNotes = $"[{utcNow.UtcDateTime:O}] Settled from {Id}: {trimmedNote}";

        return new QuotaLot(
            newChildId,
            QuotaLotOwnerType.Partner,
            partnerId,
            totalQuotas: quantity,
            availableQuotas: quantity,
            lockedQuotas: 0,
            inNegotiationQuotas: 0,
            unitAccountingValue: unitAccountingValue,
            acquisitionDate: acquisitionDate,
            origin: overrideOrigin ?? Origin,
            status: QuotaLotStatus.Active,
            notes: childNotes,
            utcNow: utcNow,
            parentLotId: Id);
    }

    private void ValidateTransferGuards(
        long quantity,
        QuotaLotOwnerType targetOwnerType,
        Guid? targetPartnerId,
        string reason,
        out string trimmedReason)
    {
        if (Status != QuotaLotStatus.Active)
        {
            throw new DomainException("quotalot.not_active", "Transfer is only permitted on Active quota lots.");
        }

        if (!Enum.IsDefined(targetOwnerType))
        {
            throw new DomainException("quotalot.invalid_owner_type", "Invalid target owner type.");
        }

        if (targetOwnerType == QuotaLotOwnerType.Partner && (!targetPartnerId.HasValue || targetPartnerId.Value == Guid.Empty))
        {
            throw new DomainException("quotalot.partner_empty", "Target partner Id is required when transferring to a Partner.");
        }

        var normalizedTargetPartner = targetOwnerType == QuotaLotOwnerType.Partner ? targetPartnerId : null;
        if (OwnerType == targetOwnerType && PartnerId == normalizedTargetPartner)
        {
            throw new DomainException("quotalot.same_holder", "Target holder must differ from current holder.");
        }

        if (quantity <= 0)
        {
            throw new DomainException("quotalot.invalid_transfer_quantity", "Transfer quantity must be greater than zero.");
        }

        if (quantity > AvailableQuotas)
        {
            throw new DomainException(
                "quotalot.insufficient_available",
                $"Cannot transfer {quantity} quotas because only {AvailableQuotas} quotas are available in this lot.");
        }

        trimmedReason = reason?.Trim() ?? string.Empty;
        if (trimmedReason.Length < MinTransferReasonLength || trimmedReason.Length > MaxTransferReasonLength)
        {
            throw new DomainException(
                "quotalot.invalid_transfer_reason",
                $"Transfer justification must be between {MinTransferReasonLength} and {MaxTransferReasonLength} characters.");
        }
    }
}
