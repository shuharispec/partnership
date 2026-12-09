using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns;

public sealed record AdhesionRequestDto(
    Guid Id,
    Guid CampaignId,
    Guid PartnerId,
    string PartnerName,
    long RequestedQuotas,
    decimal UnitPrice,
    decimal TotalAmount,
    string Status,
    string? RejectionReason,
    DateTimeOffset CreatedAt)
{
    public static AdhesionRequestDto FromEntity(AdhesionRequest entity) => new(
        entity.Id,
        entity.CampaignId,
        entity.PartnerId,
        entity.PartnerName,
        entity.RequestedQuotas,
        entity.UnitPrice,
        entity.TotalAmount,
        entity.Status.ToString(),
        entity.RejectionReason,
        entity.CreatedAt);
}

public sealed record CampaignDetailDto(
    CampaignDto Campaign,
    long CompanyTotalAuthorized,
    long PartnerCurrentQuotas,
    AdhesionRequestDto? ExistingPendingRequest);

public sealed record AdhesionQueueItemDto(
    Guid Id,
    Guid CampaignId,
    string CampaignName,
    string CampaignStatus,
    long CampaignRemainingQuotas,
    Guid PartnerId,
    string PartnerName,
    long RequestedQuotas,
    decimal UnitPrice,
    decimal TotalAmount,
    string Status,
    string? RejectionReason,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static AdhesionQueueItemDto FromEntities(AdhesionRequest entity, Campaign campaign) => new(
        entity.Id,
        entity.CampaignId,
        campaign.Name,
        campaign.Status.ToString(),
        campaign.RemainingQuotas,
        entity.PartnerId,
        entity.PartnerName,
        entity.RequestedQuotas,
        entity.UnitPrice,
        entity.TotalAmount,
        entity.Status.ToString(),
        entity.RejectionReason,
        entity.CreatedAt,
        entity.UpdatedAt);
}

public sealed record AdhesionQueueSummaryDto(
    int PendingCount,
    int ApprovedCount,
    int RejectedCount,
    long PendingQuotas,
    decimal PendingAmount,
    IReadOnlyList<AdhesionQueueItemDto> Items);
