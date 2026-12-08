using Partnership.Domain.Common;
using Partnership.Domain.Partners.Events;

namespace Partnership.Domain.Partners;

public sealed class Partner : Entity
{
    public Guid UserId { get; private set; }
    public PartnerTier Tier { get; private set; }
    public PartnerStatus Status { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public DateTimeOffset? DeletedAt { get; private set; }
    public bool IsDeleted => DeletedAt.HasValue;

    private Partner()
    {
    }

    private Partner(
        Guid id,
        Guid userId,
        PartnerTier tier,
        PartnerStatus status,
        DateTimeOffset utcNow)
    {
        Id = id;
        UserId = userId;
        Tier = tier;
        Status = status;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static Partner Create(
        Guid userId,
        PartnerTier tier,
        DateTimeOffset utcNow,
        PartnerStatus status = PartnerStatus.Pending,
        Guid? id = null)
    {
        if (userId == Guid.Empty)
        {
            throw new DomainException("partner.user_required", "UserId is required for a Partner.");
        }

        ValidateTier(tier);
        ValidateStatus(status);

        var partnerId = id ?? Guid.NewGuid();
        if (partnerId == Guid.Empty)
        {
            throw new DomainException("partner.id_empty", "Partner Id must not be empty.");
        }

        var partner = new Partner(partnerId, userId, tier, status, utcNow);
        partner.RaiseDomainEvent(new PartnerCreatedDomainEvent(
            Guid.NewGuid(),
            partner.Id,
            partner.UserId,
            partner.Tier,
            partner.Status,
            utcNow));

        return partner;
    }

    public void ChangeTier(PartnerTier newTier, DateTimeOffset utcNow)
    {
        EnsureNotDeleted();
        ValidateTier(newTier);

        if (Tier == newTier)
        {
            return;
        }

        var previousTier = Tier;
        Tier = newTier;
        UpdatedAt = utcNow;

        RaiseDomainEvent(new PartnerTierChangedDomainEvent(
            Guid.NewGuid(),
            Id,
            previousTier,
            newTier,
            utcNow));
    }

    public void ChangeStatus(PartnerStatus newStatus, DateTimeOffset utcNow)
    {
        EnsureNotDeleted();
        ValidateStatus(newStatus);

        if (Status == newStatus)
        {
            return;
        }

        if (Status is PartnerStatus.Active or PartnerStatus.Suspended && newStatus == PartnerStatus.Pending)
        {
            throw new DomainException(
                "partner.invalid_status_transition",
                $"Cannot transition partner status from '{Status}' back to '{newStatus}'.");
        }

        var previousStatus = Status;
        Status = newStatus;
        UpdatedAt = utcNow;

        RaiseDomainEvent(new PartnerStatusChangedDomainEvent(
            Guid.NewGuid(),
            Id,
            previousStatus,
            newStatus,
            utcNow));
    }

    public void SoftDelete(DateTimeOffset utcNow)
    {
        EnsureNotDeleted();

        DeletedAt = utcNow;
        UpdatedAt = utcNow;
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("partner.already_deleted", "Cannot modify a deleted partner.");
        }
    }

    private static void ValidateTier(PartnerTier tier)
    {
        if (!Enum.IsDefined(tier))
        {
            throw new DomainException("partner.tier_invalid", "Tier must be one of: Bronze, Silver, Gold.");
        }
    }

    private static void ValidateStatus(PartnerStatus status)
    {
        if (!Enum.IsDefined(status))
        {
            throw new DomainException("partner.status_invalid", "Status must be one of: Pending, Active, Suspended.");
        }
    }
}
