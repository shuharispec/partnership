using Partnership.Domain.Common;

namespace Partnership.Domain.CapTable;

public sealed class CompanyEquity : Entity
{
    public long TotalAuthorized { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    private CompanyEquity()
    {
    }

    private CompanyEquity(Guid id, long totalAuthorized, DateTimeOffset utcNow)
    {
        Id = id;
        TotalAuthorized = totalAuthorized;
        UpdatedAt = utcNow;
    }

    public static CompanyEquity Create(long totalAuthorized, DateTimeOffset utcNow, Guid? id = null)
    {
        if (totalAuthorized <= 0)
        {
            throw new DomainException("equity.invalid_total", "Total authorized quotas must be greater than zero.");
        }

        return new CompanyEquity(id ?? Guid.NewGuid(), totalAuthorized, utcNow);
    }
}
