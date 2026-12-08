using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Ports;

public interface IAdhesionRepository
{
    Task<AdhesionRequest?> GetPendingByCampaignAndUserAsync(
        Guid campaignId,
        string userId,
        CancellationToken cancellationToken = default);

    Task AddAsync(AdhesionRequest request, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);

    Task<CampaignDetailDto?> GetCampaignDetailAsync(
        Guid campaignId,
        string userId,
        CancellationToken cancellationToken = default);
}
