using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Ports;

public interface IAdhesionRepository
{
    Task<AdhesionRequest?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default);

    Task<AdhesionRequest?> GetPendingByCampaignAndPartnerAsync(
        Guid campaignId,
        Guid partnerId,
        CancellationToken cancellationToken = default);

    Task AddAsync(AdhesionRequest request, CancellationToken cancellationToken = default);

    Task AddOrUpdateCapTableQuotasAsync(
        Guid partnerId,
        long quotas,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);

    Task<CampaignDetailDto?> GetCampaignDetailAsync(
        Guid campaignId,
        Guid? partnerId,
        CancellationToken cancellationToken = default);

    Task<AdhesionQueueSummaryDto> GetQueueAsync(
        string? status,
        Guid? campaignId,
        string? search,
        CancellationToken cancellationToken = default);
}
