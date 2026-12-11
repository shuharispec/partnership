using Partnership.Domain.Common;

namespace Partnership.Domain.CapTable;

public enum CapTableLedgerEventType
{
    Intake = 1,
    WriteOff = 2,
    AdhesionAllocation = 3,
    Transfer = 4,
    Split = 5
}

public sealed class CapTableLedgerEntry : Entity
{
    public const int MaxActorDisplayNameLength = 200;
    public const int MaxReferenceTypeLength = 50;
    public const int MaxNotesLength = 1000;

    public long SequenceNumber { get; private set; }
    public CapTableLedgerEventType EventType { get; private set; }
    public DateTimeOffset OccurredAt { get; private set; }
    public DateOnly? EffectiveDate { get; private set; }
    public Guid? ActorUserId { get; private set; }
    public string ActorDisplayName { get; private set; } = string.Empty;
    public Guid? SourceLotId { get; private set; }
    public Guid? TargetLotId { get; private set; }
    public Guid? PartnerId { get; private set; }
    public long Quantity { get; private set; }
    public decimal? UnitValue { get; private set; }
    public string ReferenceType { get; private set; } = string.Empty;
    public Guid? ReferenceId { get; private set; }
    public string? Notes { get; private set; }
    public long TotalAuthorizedBefore { get; private set; }
    public long InTreasuryBefore { get; private set; }
    public long DistributedBefore { get; private set; }
    public long TotalAuthorizedAfter { get; private set; }
    public long InTreasuryAfter { get; private set; }
    public long DistributedAfter { get; private set; }

    private CapTableLedgerEntry()
    {
    }

    private CapTableLedgerEntry(
        Guid id,
        CapTableLedgerEventType eventType,
        DateTimeOffset occurredAt,
        DateOnly? effectiveDate,
        Guid? actorUserId,
        string actorDisplayName,
        Guid? sourceLotId,
        Guid? targetLotId,
        Guid? partnerId,
        long quantity,
        decimal? unitValue,
        string referenceType,
        Guid? referenceId,
        string? notes,
        long totalAuthorizedBefore,
        long inTreasuryBefore,
        long distributedBefore,
        long totalAuthorizedAfter,
        long inTreasuryAfter,
        long distributedAfter)
    {
        Id = id;
        EventType = eventType;
        OccurredAt = occurredAt;
        EffectiveDate = effectiveDate;
        ActorUserId = actorUserId;
        ActorDisplayName = actorDisplayName;
        SourceLotId = sourceLotId;
        TargetLotId = targetLotId;
        PartnerId = partnerId;
        Quantity = quantity;
        UnitValue = unitValue;
        ReferenceType = referenceType;
        ReferenceId = referenceId;
        Notes = notes;
        TotalAuthorizedBefore = totalAuthorizedBefore;
        InTreasuryBefore = inTreasuryBefore;
        DistributedBefore = distributedBefore;
        TotalAuthorizedAfter = totalAuthorizedAfter;
        InTreasuryAfter = inTreasuryAfter;
        DistributedAfter = distributedAfter;
    }

    public static CapTableLedgerEntry Create(
        CapTableLedgerEventType eventType,
        DateTimeOffset occurredAt,
        DateOnly? effectiveDate,
        Guid? actorUserId,
        string actorDisplayName,
        Guid? sourceLotId,
        Guid? targetLotId,
        Guid? partnerId,
        long quantity,
        decimal? unitValue,
        string referenceType,
        Guid? referenceId,
        string? notes,
        long totalAuthorizedBefore,
        long inTreasuryBefore,
        long distributedBefore,
        long totalAuthorizedAfter,
        long inTreasuryAfter,
        long distributedAfter,
        Guid? id = null)
    {
        if (!Enum.IsDefined(eventType))
        {
            throw new DomainException("ledger.invalid_event_type", "Invalid Cap Table ledger event type.");
        }

        if (quantity <= 0)
        {
            throw new DomainException("ledger.invalid_quantity", "Ledger entry quantity must be greater than zero.");
        }

        if (unitValue.HasValue && unitValue.Value < 0)
        {
            throw new DomainException("ledger.invalid_unit_value", "Ledger entry unit value cannot be negative.");
        }

        var trimmedActor = actorDisplayName?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedActor))
        {
            throw new DomainException("ledger.actor_required", "Actor display name is required.");
        }

        if (trimmedActor.Length > MaxActorDisplayNameLength)
        {
            trimmedActor = trimmedActor[..MaxActorDisplayNameLength];
        }

        var trimmedRefType = referenceType?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedRefType) || trimmedRefType.Length > MaxReferenceTypeLength)
        {
            throw new DomainException(
                "ledger.invalid_reference_type",
                $"Reference type must be between 1 and {MaxReferenceTypeLength} characters.");
        }

        var normalizedNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        if (normalizedNotes is not null && normalizedNotes.Length > MaxNotesLength)
        {
            normalizedNotes = normalizedNotes[..MaxNotesLength];
        }

        if (totalAuthorizedBefore < 0 || inTreasuryBefore < 0 || distributedBefore < 0 ||
            totalAuthorizedAfter < 0 || inTreasuryAfter < 0 || distributedAfter < 0)
        {
            throw new DomainException("ledger.negative_balance", "Ledger balance snapshots cannot be negative.");
        }

        if (inTreasuryBefore + distributedBefore != totalAuthorizedBefore)
        {
            throw new DomainException(
                "ledger.inconsistent_before_balance",
                "Before balance snapshot violates InTreasury + Distributed == TotalAuthorized.");
        }

        if (inTreasuryAfter + distributedAfter != totalAuthorizedAfter)
        {
            throw new DomainException(
                "ledger.inconsistent_after_balance",
                "After balance snapshot violates InTreasury + Distributed == TotalAuthorized.");
        }

        return new CapTableLedgerEntry(
            id ?? Guid.NewGuid(),
            eventType,
            occurredAt,
            effectiveDate,
            actorUserId,
            trimmedActor,
            sourceLotId,
            targetLotId,
            partnerId,
            quantity,
            unitValue,
            trimmedRefType,
            referenceId,
            normalizedNotes,
            totalAuthorizedBefore,
            inTreasuryBefore,
            distributedBefore,
            totalAuthorizedAfter,
            inTreasuryAfter,
            distributedAfter);
    }

    public static CapTableLedgerEntry CreateIntake(
        Guid? targetLotId,
        long quantity,
        decimal unitValue,
        DateOnly effectiveDate,
        Guid? actorUserId,
        string actorDisplayName,
        long totalAuthorizedBefore,
        long distributedBefore,
        string? notes,
        DateTimeOffset occurredAt,
        string referenceType = "QuotaLot",
        Guid? referenceId = null)
    {
        var inTreasuryBefore = Math.Max(0L, totalAuthorizedBefore - distributedBefore);
        var totalAuthorizedAfter = totalAuthorizedBefore + quantity;
        var inTreasuryAfter = inTreasuryBefore + quantity;

        return Create(
            CapTableLedgerEventType.Intake,
            occurredAt,
            effectiveDate,
            actorUserId,
            actorDisplayName,
            sourceLotId: null,
            targetLotId: targetLotId,
            partnerId: null,
            quantity,
            unitValue,
            referenceType,
            referenceId ?? targetLotId,
            notes,
            totalAuthorizedBefore,
            inTreasuryBefore,
            distributedBefore,
            totalAuthorizedAfter,
            inTreasuryAfter,
            distributedBefore);
    }

    public static CapTableLedgerEntry CreateWriteOff(
        Guid sourceLotId,
        long quantity,
        decimal? unitValue,
        Guid? actorUserId,
        string actorDisplayName,
        long totalAuthorizedBefore,
        long distributedBefore,
        string reason,
        DateTimeOffset occurredAt)
    {
        var inTreasuryBefore = Math.Max(0L, totalAuthorizedBefore - distributedBefore);
        var totalAuthorizedAfter = totalAuthorizedBefore - quantity;
        var inTreasuryAfter = inTreasuryBefore - quantity;

        return Create(
            CapTableLedgerEventType.WriteOff,
            occurredAt,
            effectiveDate: null,
            actorUserId,
            actorDisplayName,
            sourceLotId: sourceLotId,
            targetLotId: null,
            partnerId: null,
            quantity,
            unitValue,
            referenceType: "QuotaLot",
            referenceId: sourceLotId,
            notes: reason,
            totalAuthorizedBefore,
            inTreasuryBefore,
            distributedBefore,
            totalAuthorizedAfter,
            inTreasuryAfter,
            distributedBefore);
    }

    public static CapTableLedgerEntry CreateAdhesionAllocation(
        Guid partnerId,
        Guid adhesionId,
        long quantity,
        decimal? unitValue,
        Guid? actorUserId,
        string actorDisplayName,
        long totalAuthorizedBefore,
        long distributedBefore,
        string? notes,
        DateTimeOffset occurredAt,
        Guid? sourceLotId = null,
        Guid? targetLotId = null,
        string referenceType = "AdhesionRequest")
    {
        var inTreasuryBefore = Math.Max(0L, totalAuthorizedBefore - distributedBefore);
        var distributedAfter = distributedBefore + quantity;
        var inTreasuryAfter = Math.Max(0L, totalAuthorizedBefore - distributedAfter);

        return Create(
            CapTableLedgerEventType.AdhesionAllocation,
            occurredAt,
            effectiveDate: null,
            actorUserId,
            actorDisplayName,
            sourceLotId,
            targetLotId,
            partnerId,
            quantity,
            unitValue,
            referenceType,
            referenceId: adhesionId,
            notes,
            totalAuthorizedBefore,
            inTreasuryBefore,
            distributedBefore,
            totalAuthorizedBefore,
            inTreasuryAfter,
            distributedAfter);
    }

    public static CapTableLedgerEntry CreateLotTransfer(
        CapTableLedgerEventType eventType,
        Guid sourceLotId,
        Guid targetLotId,
        Guid? partnerId,
        long quantity,
        decimal unitValue,
        long distributedDelta,
        Guid? actorUserId,
        string actorDisplayName,
        long totalAuthorizedBefore,
        long distributedBefore,
        string notes,
        DateTimeOffset occurredAt)
    {
        if (eventType != CapTableLedgerEventType.Transfer && eventType != CapTableLedgerEventType.Split)
        {
            throw new DomainException("ledger.invalid_event_type", "Lot transfer ledger entry must use Transfer or Split.");
        }

        var inTreasuryBefore = Math.Max(0L, totalAuthorizedBefore - distributedBefore);
        var distributedAfter = distributedBefore + distributedDelta;
        var inTreasuryAfter = totalAuthorizedBefore - distributedAfter;

        return Create(
            eventType,
            occurredAt,
            effectiveDate: null,
            actorUserId,
            actorDisplayName,
            sourceLotId: sourceLotId,
            targetLotId: targetLotId,
            partnerId: partnerId,
            quantity: quantity,
            unitValue: unitValue,
            referenceType: "LotTransfer",
            referenceId: sourceLotId,
            notes: notes,
            totalAuthorizedBefore: totalAuthorizedBefore,
            inTreasuryBefore: inTreasuryBefore,
            distributedBefore: distributedBefore,
            totalAuthorizedAfter: totalAuthorizedBefore,
            inTreasuryAfter: inTreasuryAfter,
            distributedAfter: distributedAfter);
    }
}
