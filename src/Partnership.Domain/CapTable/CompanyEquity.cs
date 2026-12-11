using Partnership.Domain.Common;

namespace Partnership.Domain.CapTable;

public sealed class CompanyEquity : Entity
{
    public long TotalAuthorized { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public uint RowVersion { get; private set; }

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
        if (totalAuthorized < 0)
        {
            throw new DomainException("equity.invalid_total", "Total authorized quotas cannot be negative.");
        }

        return new CompanyEquity(id ?? Guid.NewGuid(), totalAuthorized, utcNow);
    }

    public void ApplyDelta(long delta, DateTimeOffset utcNow)
    {
        var next = TotalAuthorized + delta;
        if (next < 0)
        {
            throw new DomainException("equity.invalid_total", "Total authorized quotas cannot be negative.");
        }

        TotalAuthorized = next;
        UpdatedAt = utcNow;
    }
}
