using Partnership.Application.Common.CQRS;
using Partnership.Application.People.Ports;

namespace Partnership.Application.People.Queries.GetPeople;

public sealed record GetPeopleQuery(bool? PromotedOnly = null);

public sealed class GetPeopleQueryHandler(IPersonDirectory directory)
    : IQueryHandler<GetPeopleQuery, IReadOnlyList<PersonSummaryDto>>
{
    public Task<IReadOnlyList<PersonSummaryDto>> HandleAsync(
        GetPeopleQuery query,
        CancellationToken cancellationToken = default)
        => directory.GetPeopleAsync(query.PromotedOnly, cancellationToken);
}
