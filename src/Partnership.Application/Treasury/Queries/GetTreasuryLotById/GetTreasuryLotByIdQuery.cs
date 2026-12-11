using Partnership.Application.Common.CQRS;
using Partnership.Application.Treasury.Ports;

namespace Partnership.Application.Treasury.Queries.GetTreasuryLotById;

public sealed record GetTreasuryLotByIdQuery(Guid LotId);

public sealed class GetTreasuryLotByIdQueryHandler(ITreasuryRepository repository)
    : IQueryHandler<GetTreasuryLotByIdQuery, QuotaLotDto?>
{
    public Task<QuotaLotDto?> HandleAsync(
        GetTreasuryLotByIdQuery query,
        CancellationToken cancellationToken = default)
        => repository.GetLotDtoByIdAsync(query.LotId, cancellationToken);
}
