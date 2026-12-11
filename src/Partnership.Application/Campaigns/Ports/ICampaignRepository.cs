using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Ports;

public sealed record SettledLotSlice(Guid SourceLotId, Guid TargetLotId, long Quantity);

public interface ICampaignRepository
{
    Task<Campaign?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task AddAsync(Campaign campaign, CancellationToken cancellationToken = default);
    Task<long> GetAvailableTreasuryQuotasAsync(Guid? excludeCampaignId = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CampaignBoundLotDto>> ReplaceLotBindingsAsync(
        Guid campaignId,
        long totalQuotas,
        IReadOnlyList<CampaignLotAllocationInput>? lotAllocations,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default);
    Task ValidateBoundLotsForPublishAsync(Guid campaignId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CampaignBoundLotDto>> GetBoundLotsAsync(Guid campaignId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SettledLotSlice>> SettleAdhesionLotsAsync(
        Guid campaignId,
        Guid partnerId,
        long quantity,
        decimal unitPrice,
        string campaignName,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
