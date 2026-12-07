using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Ports;

public interface ICampaignReadRepository
{
    Task<CampaignsSummaryDto> GetSummaryAsync(
        string? search = null,
        CampaignStatus? status = null,
        CancellationToken cancellationToken = default);
}
