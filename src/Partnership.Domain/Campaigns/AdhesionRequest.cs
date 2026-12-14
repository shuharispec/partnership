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
    public const int MaxPartnerNameLength = 200;
    public const int MinRejectionReasonLength = 3;
    public const int MaxRejectionReasonLength = 500;

    public Guid CampaignId { get; private set; }
    public Guid PartnerId { get; private set; }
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
        Guid partnerId,
        string partnerName,
        long requestedQuotas,
        decimal unitPrice,
        DateTimeOffset utcNow)
    {
        Id = id;
        CampaignId = campaignId;
        PartnerId = partnerId;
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
        Guid partnerId,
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

        if (partnerId == Guid.Empty)
        {
            throw new DomainException("adhesion.partner_required", "Partner identifier is required.");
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

        var normalizedPartnerName = string.IsNullOrWhiteSpace(partnerName)
            ? partnerId.ToString()
            : partnerName.Trim();

        if (normalizedPartnerName.Length > MaxPartnerNameLength)
        {
            normalizedPartnerName = normalizedPartnerName[..MaxPartnerNameLength];
        }

        return new AdhesionRequest(
            id ?? Guid.NewGuid(),
            campaign.Id,
            partnerId,
            normalizedPartnerName,
            requestedQuotas,
            campaign.UnitPrice,
            utcNow);
    }

    public void Approve(DateTimeOffset utcNow)
    {
        if (Status != AdhesionStatus.Pending)
        {
            throw new DomainException(
                "adhesion.not_pending",
                "Only Pending adhesion requests can be approved.");
        }

        Status = AdhesionStatus.Approved;
        RejectionReason = null;
        UpdatedAt = utcNow;
    }

    public void Reject(string? reason, DateTimeOffset utcNow)
    {
        if (Status != AdhesionStatus.Pending)
        {
            throw new DomainException(
                "adhesion.not_pending",
                "Only Pending adhesion requests can be rejected.");
        }

        var trimmed = (reason ?? string.Empty).Trim();
        if (trimmed.Length < MinRejectionReasonLength)
        {
            throw new DomainException(
                "adhesion.rejection_reason_required",
                $"Rejection reason must be at least {MinRejectionReasonLength} characters.");
        }

        if (trimmed.Length > MaxRejectionReasonLength)
        {
            throw new DomainException(
                "adhesion.rejection_reason_too_long",
                $"Rejection reason must not exceed {MaxRejectionReasonLength} characters.");
        }

        Status = AdhesionStatus.Rejected;
        RejectionReason = trimmed;
        UpdatedAt = utcNow;
    }
}
