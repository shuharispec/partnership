using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Ports;

public interface ICampaignRepository
{
    Task<Campaign?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task AddAsync(Campaign campaign, CancellationToken cancellationToken = default);
    Task<long> GetAvailableTreasuryQuotasAsync(Guid? excludeCampaignId = null, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
