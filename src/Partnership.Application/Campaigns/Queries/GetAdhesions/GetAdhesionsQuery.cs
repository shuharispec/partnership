using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;

namespace Partnership.Application.Campaigns.Queries.GetAdhesions;

public sealed record GetAdhesionsQuery(
    string? Status = null,
    Guid? CampaignId = null,
    string? Search = null);

public sealed class GetAdhesionsQueryHandler(IAdhesionRepository adhesionRepository)
    : IQueryHandler<GetAdhesionsQuery, AdhesionQueueSummaryDto>
{
    public Task<AdhesionQueueSummaryDto> HandleAsync(
        GetAdhesionsQuery query,
        CancellationToken cancellationToken = default)
        => adhesionRepository.GetQueueAsync(query.Status, query.CampaignId, query.Search, cancellationToken);
}
