using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns.Queries.GetCampaigns;

public sealed record GetCampaignsQuery(string? Search = null, string? Status = null);

public sealed class GetCampaignsQueryHandler(ICampaignReadRepository readRepository)
    : IQueryHandler<GetCampaignsQuery, CampaignsSummaryDto>
{
    public Task<CampaignsSummaryDto> HandleAsync(
        GetCampaignsQuery query,
        CancellationToken cancellationToken = default)
    {
        CampaignStatus? parsedStatus = null;
        if (!string.IsNullOrWhiteSpace(query.Status)
            && Enum.TryParse<CampaignStatus>(query.Status.Trim(), ignoreCase: true, out var status))
        {
            parsedStatus = status;
        }

        return readRepository.GetSummaryAsync(query.Search?.Trim(), parsedStatus, cancellationToken);
    }
}
