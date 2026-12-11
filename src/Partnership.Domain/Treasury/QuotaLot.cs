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

    public QuotaLotOwnerType OwnerType { get; private set; }
    public Guid? PartnerId { get; private set; }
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
        DateTimeOffset utcNow)
    {
        Id = id;
        OwnerType = ownerType;
        PartnerId = partnerId;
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
}
