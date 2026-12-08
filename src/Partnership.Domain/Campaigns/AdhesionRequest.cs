using Partnership.Domain.Common;

namespace Partnership.Domain.Campaigns;

public enum AdhesionStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3
}

public sealed class AdhesionRequest : Entity
{
    public const int MaxUserIdLength = 256;
    public const int MaxPartnerNameLength = 200;
    public const int MaxRejectionReasonLength = 500;

    public Guid CampaignId { get; private set; }
    public string UserId { get; private set; } = string.Empty;
    public string PartnerName { get; private set; } = string.Empty;
    public long RequestedQuotas { get; private set; }
    public decimal UnitPrice { get; private set; }
    public decimal TotalAmount { get; private set; }
    public AdhesionStatus Status { get; private set; }
    public string? RejectionReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    private AdhesionRequest()
    {
    }

    private AdhesionRequest(
        Guid id,
        Guid campaignId,
        string userId,
        string partnerName,
        long requestedQuotas,
        decimal unitPrice,
        DateTimeOffset utcNow)
    {
        Id = id;
        CampaignId = campaignId;
        UserId = userId;
        PartnerName = partnerName;
        RequestedQuotas = requestedQuotas;
        UnitPrice = unitPrice;
        TotalAmount = requestedQuotas * unitPrice;
        Status = AdhesionStatus.Pending;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static AdhesionRequest Create(
        Campaign campaign,
        string? userId,
        string? partnerName,
        long requestedQuotas,
        DateTimeOffset utcNow,
        Guid? id = null)
    {
        ArgumentNullException.ThrowIfNull(campaign);

        if (campaign.Status != CampaignStatus.Active)
        {
            throw new DomainException(
                "adhesion.campaign_not_active",
                "Only Active campaigns accept adhesion requests.");
        }

        if (requestedQuotas < 1)
        {
            throw new DomainException(
                "adhesion.invalid_quotas",
                "Requested quotas must be at least 1.");
        }

        if (requestedQuotas > campaign.RemainingQuotas)
        {
            throw new DomainException(
                "adhesion.exceeds_remaining_quotas",
                $"Requested quotas ({requestedQuotas}) exceed campaign remaining quotas ({campaign.RemainingQuotas}).");
        }

        var normalizedUserId = userId?.Trim();
        if (string.IsNullOrWhiteSpace(normalizedUserId))
        {
            throw new DomainException("adhesion.user_required", "User identifier is required.");
        }

        var normalizedPartnerName = string.IsNullOrWhiteSpace(partnerName)
            ? normalizedUserId
            : partnerName.Trim();

        if (normalizedUserId.Length > MaxUserIdLength)
        {
            normalizedUserId = normalizedUserId[..MaxUserIdLength];
        }

        if (normalizedPartnerName.Length > MaxPartnerNameLength)
        {
            normalizedPartnerName = normalizedPartnerName[..MaxPartnerNameLength];
        }

        return new AdhesionRequest(
            id ?? Guid.NewGuid(),
            campaign.Id,
            normalizedUserId,
            normalizedPartnerName,
            requestedQuotas,
            campaign.UnitPrice,
            utcNow);
    }
}
