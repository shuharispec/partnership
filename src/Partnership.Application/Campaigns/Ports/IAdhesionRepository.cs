using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Ports;

public interface IAdhesionRepository
{
    Task<AdhesionRequest?> GetPendingByCampaignAndPartnerAsync(
        Guid campaignId,
        Guid partnerId,
        CancellationToken cancellationToken = default);

    Task AddAsync(AdhesionRequest request, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);

    Task<CampaignDetailDto?> GetCampaignDetailAsync(
        Guid campaignId,
        Guid? partnerId,
        CancellationToken cancellationToken = default);
}
