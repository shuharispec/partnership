using Partnership.Application.Common.CQRS;
using Partnership.Application.Partners.Ports;

namespace Partnership.Application.Partners.Queries.GetPartnerById;

public sealed record GetPartnerByIdQuery(Guid Id);

public sealed class GetPartnerByIdQueryHandler(
    IPartnerReadRepository readRepository) : IQueryHandler<GetPartnerByIdQuery, PartnerDto?>
{
    public Task<PartnerDto?> HandleAsync(
        GetPartnerByIdQuery query,
        CancellationToken cancellationToken)
    {
        return readRepository.GetByIdAsync(query.Id, cancellationToken);
    }
}
