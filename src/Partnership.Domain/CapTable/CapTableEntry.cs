using Partnership.Domain.Common;

namespace Partnership.Domain.CapTable;

public enum CapTablePartnerType
{
    Ativo = 1,
    Eletivo = 2
}

public sealed class CapTableEntry : Entity
{
    public Guid PartnerId { get; private set; }
    public CapTablePartnerType PartnerType { get; private set; }
    public long Quotas { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    private CapTableEntry()
    {
    }

    private CapTableEntry(
        Guid id,
        Guid partnerId,
        CapTablePartnerType partnerType,
        long quotas,
        DateTimeOffset utcNow)
    {
        Id = id;
        PartnerId = partnerId;
        PartnerType = partnerType;
        Quotas = quotas;
        UpdatedAt = utcNow;
    }

    public static CapTableEntry Create(
        Guid partnerId,
        CapTablePartnerType partnerType,
        long quotas,
        DateTimeOffset utcNow,
        Guid? id = null)
    {
        if (partnerId == Guid.Empty)
        {
            throw new DomainException("captable.partner_empty", "Partner Id must not be empty.");
        }

        if (!Enum.IsDefined(partnerType))
        {
            throw new DomainException("captable.invalid_partner_type", "Invalid partner type.");
        }

        if (quotas < 0)
        {
            throw new DomainException("captable.negative_quotas", "Quotas cannot be negative.");
        }

        return new CapTableEntry(id ?? Guid.NewGuid(), partnerId, partnerType, quotas, utcNow);
    }

    public void AddQuotas(long delta, DateTimeOffset utcNow)
    {
        if (delta <= 0)
        {
            throw new DomainException("captable.invalid_delta", "Quota delta must be positive.");
        }

        Quotas += delta;
        UpdatedAt = utcNow;
    }

    public void RemoveQuotas(long delta, DateTimeOffset utcNow)
    {
        if (delta <= 0)
        {
            throw new DomainException("captable.invalid_delta", "Quota delta must be positive.");
        }

        if (delta > Quotas)
        {
            throw new DomainException(
                "captable.insufficient_quotas",
                $"Cannot remove {delta} quotas because partner only holds {Quotas} quotas in the Cap Table.");
        }

        Quotas -= delta;
        UpdatedAt = utcNow;
    }
}
