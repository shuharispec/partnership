using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;

namespace Partnership.Application.CapTable.Queries.GetCapTableSummary;

public sealed record GetCapTableSummaryQuery;

public sealed class GetCapTableSummaryQueryHandler(ICapTableReadRepository readRepository)
    : IQueryHandler<GetCapTableSummaryQuery, CapTableSummaryDto>
{
    public Task<CapTableSummaryDto> HandleAsync(
        GetCapTableSummaryQuery query,
        CancellationToken cancellationToken = default)
        => readRepository.GetSummaryAsync(cancellationToken);
}
