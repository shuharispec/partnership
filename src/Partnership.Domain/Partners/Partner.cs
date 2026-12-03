using Partnership.Domain.Common;
using Partnership.Domain.Partners.Events;
using Partnership.Domain.ValueObjects;

namespace Partnership.Domain.Partners;

public sealed class Partner : Entity
{
    public const int MaxNameLength = 200;

    public string Name { get; private set; } = string.Empty;
    public TaxId TaxId { get; private set; } = null!;
    public Email Email { get; private set; } = null!;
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
        string name,
        TaxId taxId,
        Email email,
        PartnerTier tier,
        PartnerStatus status,
        DateTimeOffset utcNow)
    {
        Id = id;
        Name = name;
        TaxId = taxId;
        Email = email;
        Tier = tier;
        Status = status;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static Partner Create(
        string? name,
        TaxId taxId,
        Email email,
        PartnerTier tier,
        DateTimeOffset utcNow,
        PartnerStatus status = PartnerStatus.Pending,
        Guid? id = null)
    {
        var validatedName = ValidateName(name);
        ArgumentNullException.ThrowIfNull(taxId);
        ArgumentNullException.ThrowIfNull(email);
        ValidateTier(tier);
        ValidateStatus(status);

        var partnerId = id ?? Guid.NewGuid();
        if (partnerId == Guid.Empty)
        {
            throw new DomainException("partner.id_empty", "Partner Id must not be empty.");
        }

        var partner = new Partner(partnerId, validatedName, taxId, email, tier, status, utcNow);
        partner.RaiseDomainEvent(new PartnerCreatedDomainEvent(
            Guid.NewGuid(),
            partner.Id,
            partner.Name,
            partner.TaxId.Value,
            partner.Email.Value,
            partner.Tier,
            partner.Status,
            utcNow));

        return partner;
    }

    public void UpdateDetails(string? name, TaxId taxId, Email email, DateTimeOffset utcNow)
    {
        EnsureNotDeleted();
        var validatedName = ValidateName(name);
        ArgumentNullException.ThrowIfNull(taxId);
        ArgumentNullException.ThrowIfNull(email);

        Name = validatedName;
        TaxId = taxId;
        Email = email;
        UpdatedAt = utcNow;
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

    private static string ValidateName(string? rawName)
    {
        var trimmed = rawName?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            throw new DomainException("partner.name_required", "Name is required.");
        }

        if (trimmed.Length > MaxNameLength)
        {
            throw new DomainException(
                "partner.name_too_long",
                $"Name must not exceed {MaxNameLength} characters.");
        }

        return trimmed;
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
