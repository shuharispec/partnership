using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns;

public sealed record AdhesionRequestDto(
    Guid Id,
    Guid CampaignId,
    string UserId,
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
        entity.UserId,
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
