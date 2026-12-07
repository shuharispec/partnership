using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;

namespace Partnership.Application.Campaigns.Queries.GetCampaignDetail;

public sealed record GetCampaignDetailQuery(Guid CampaignId, string UserId);

public sealed class GetCampaignDetailQueryHandler(IAdhesionRepository adhesionRepository)
    : IQueryHandler<GetCampaignDetailQuery, CampaignDetailDto?>
{
    public Task<CampaignDetailDto?> HandleAsync(
        GetCampaignDetailQuery query,
        CancellationToken cancellationToken = default)
        => adhesionRepository.GetCampaignDetailAsync(query.CampaignId, query.UserId, cancellationToken);
}
