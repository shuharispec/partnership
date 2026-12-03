using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners.Ports;

namespace Partnership.Application.Partners.Queries.GetPartners;

public sealed class GetPartnersQueryHandler(
    IPartnerReadRepository readRepository) : IQueryHandler<GetPartnersQuery, PagedResult<PartnerDto>>
{
    public Task<PagedResult<PartnerDto>> HandleAsync(
        GetPartnersQuery query,
        CancellationToken cancellationToken)
    {
        return readRepository.GetPagedAsync(query.ToFilter(), cancellationToken);
    }
}
