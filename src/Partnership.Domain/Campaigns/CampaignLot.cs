using Partnership.Domain.Common;

namespace Partnership.Domain.Campaigns;

public sealed class CampaignLot : Entity
{
    public Guid CampaignId { get; private set; }
    public Guid QuotaLotId { get; private set; }
    public long AllocatedQuotas { get; private set; }
    public long ConsumedQuotas { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public long RemainingQuotas => AllocatedQuotas - ConsumedQuotas;

    private CampaignLot()
    {
    }

    private CampaignLot(
        Guid id,
        Guid campaignId,
        Guid quotaLotId,
        long allocatedQuotas,
        long consumedQuotas,
        DateTimeOffset utcNow)
    {
        Id = id;
        CampaignId = campaignId;
        QuotaLotId = quotaLotId;
        AllocatedQuotas = allocatedQuotas;
        ConsumedQuotas = consumedQuotas;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static CampaignLot Create(
        Guid campaignId,
        Guid quotaLotId,
        long allocatedQuotas,
        DateTimeOffset utcNow,
        Guid? id = null)
    {
        if (campaignId == Guid.Empty)
        {
            throw new DomainException("campaignlot.campaign_empty", "Campaign Id must not be empty.");
        }

        if (quotaLotId == Guid.Empty)
        {
            throw new DomainException("campaignlot.lot_empty", "Quota lot Id must not be empty.");
        }

        if (allocatedQuotas <= 0)
        {
            throw new DomainException("campaignlot.invalid_allocation", "Allocated quotas must be greater than zero.");
        }

        return new CampaignLot(
            id ?? Guid.NewGuid(),
            campaignId,
            quotaLotId,
            allocatedQuotas,
            consumedQuotas: 0,
            utcNow);
    }

    public void Consume(long quantity, DateTimeOffset utcNow)
    {
        if (quantity <= 0)
        {
            throw new DomainException("campaignlot.invalid_consume_quantity", "Consume quantity must be greater than zero.");
        }

        if (quantity > RemainingQuotas)
        {
            throw new DomainException(
                "campaignlot.insufficient_remaining",
                $"Cannot consume {quantity} quotas because only {RemainingQuotas} quotas remain in this campaign lot binding.");
        }

        ConsumedQuotas += quantity;
        UpdatedAt = utcNow;
    }
}
