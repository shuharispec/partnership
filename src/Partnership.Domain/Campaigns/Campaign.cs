using Partnership.Domain.Common;

namespace Partnership.Domain.Campaigns;

public enum CampaignStatus
{
    Draft = 1,
    Active = 2,
    Closed = 3
}

public sealed class Campaign : Entity
{
    public const int MaxNameLength = 200;

    public string Name { get; private set; } = string.Empty;
    public DateOnly StartDate { get; private set; }
    public DateOnly EndDate { get; private set; }
    public long TotalQuotas { get; private set; }
    public long RemainingQuotas { get; private set; }
    public decimal UnitPrice { get; private set; }
    public int VestingMonths { get; private set; }
    public int LockUpMonths { get; private set; }
    public CampaignStatus Status { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    private Campaign()
    {
    }

    private Campaign(
        Guid id,
        string name,
        DateOnly startDate,
        DateOnly endDate,
        long totalQuotas,
        decimal unitPrice,
        int vestingMonths,
        int lockUpMonths,
        CampaignStatus status,
        DateTimeOffset utcNow)
    {
        Id = id;
        Name = name;
        StartDate = startDate;
        EndDate = endDate;
        TotalQuotas = totalQuotas;
        RemainingQuotas = totalQuotas;
        UnitPrice = unitPrice;
        VestingMonths = vestingMonths;
        LockUpMonths = lockUpMonths;
        Status = status;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static Campaign Create(
        string? name,
        DateOnly startDate,
        DateOnly endDate,
        long totalQuotas,
        decimal unitPrice,
        int vestingMonths,
        int lockUpMonths,
        DateTimeOffset utcNow,
        CampaignStatus status = CampaignStatus.Draft,
        Guid? id = null)
    {
        var validatedName = ValidateParameters(name, startDate, endDate, totalQuotas, unitPrice, vestingMonths, lockUpMonths);

        return new Campaign(
            id ?? Guid.NewGuid(),
            validatedName,
            startDate,
            endDate,
            totalQuotas,
            unitPrice,
            vestingMonths,
            lockUpMonths,
            status,
            utcNow);
    }

    public void UpdateDraft(
        string? name,
        DateOnly startDate,
        DateOnly endDate,
        long totalQuotas,
        decimal unitPrice,
        int vestingMonths,
        int lockUpMonths,
        DateTimeOffset utcNow)
    {
        if (Status != CampaignStatus.Draft)
        {
            throw new DomainException("campaign.not_draft", "Only Draft campaigns can be edited.");
        }

        Name = ValidateParameters(name, startDate, endDate, totalQuotas, unitPrice, vestingMonths, lockUpMonths);
        StartDate = startDate;
        EndDate = endDate;
        TotalQuotas = totalQuotas;
        RemainingQuotas = totalQuotas;
        UnitPrice = unitPrice;
        VestingMonths = vestingMonths;
        LockUpMonths = lockUpMonths;
        UpdatedAt = utcNow;
    }

    public void Publish(DateTimeOffset utcNow)
    {
        if (Status != CampaignStatus.Draft)
        {
            throw new DomainException("campaign.cannot_publish", "Only Draft campaigns can be published.");
        }

        Status = CampaignStatus.Active;
        UpdatedAt = utcNow;
    }

    public void Close(DateTimeOffset utcNow)
    {
        if (Status != CampaignStatus.Active)
        {
            throw new DomainException("campaign.cannot_close", "Only Active campaigns can be closed.");
        }

        Status = CampaignStatus.Closed;
        UpdatedAt = utcNow;
    }

    public void ReserveQuotas(long quantity, DateTimeOffset utcNow)
    {
        if (Status != CampaignStatus.Active)
        {
            throw new DomainException("campaign.not_active", "Quotas can only be reserved from an Active campaign.");
        }

        if (quantity <= 0 || quantity > RemainingQuotas)
        {
            throw new DomainException("campaign.insufficient_quotas", "Requested quotas exceed campaign remaining balance.");
        }

        RemainingQuotas -= quantity;
        UpdatedAt = utcNow;
    }

    private static string ValidateParameters(
        string? name,
        DateOnly startDate,
        DateOnly endDate,
        long totalQuotas,
        decimal unitPrice,
        int vestingMonths,
        int lockUpMonths)
    {
        var trimmed = (name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new DomainException("campaign.name_required", "Campaign name is required.");
        }

        if (trimmed.Length > MaxNameLength)
        {
            throw new DomainException("campaign.name_too_long", $"Campaign name must not exceed {MaxNameLength} characters.");
        }

        if (endDate < startDate)
        {
            throw new DomainException("campaign.invalid_period", "End date must be on or after start date.");
        }

        if (totalQuotas <= 0)
        {
            throw new DomainException("campaign.invalid_quotas", "Total quotas must be greater than zero.");
        }

        if (unitPrice <= 0)
        {
            throw new DomainException("campaign.invalid_price", "Unit price must be greater than zero.");
        }

        if (vestingMonths < 0 || lockUpMonths < 0)
        {
            throw new DomainException("campaign.invalid_terms", "Vesting and lock-up months cannot be negative.");
        }

        return trimmed;
    }
}
