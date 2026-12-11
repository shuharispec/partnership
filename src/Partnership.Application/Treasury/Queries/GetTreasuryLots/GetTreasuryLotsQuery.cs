using Partnership.Application.Common.CQRS;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.Treasury;

namespace Partnership.Application.Treasury.Queries.GetTreasuryLots;

public sealed record GetTreasuryLotsQuery(
    QuotaLotOwnerType? OwnerType = null,
    QuotaLotStatus? Status = null);

public sealed class GetTreasuryLotsQueryHandler(
    ITreasuryRepository repository) : IQueryHandler<GetTreasuryLotsQuery, TreasuryLotsResponseDto>
{
    public Task<TreasuryLotsResponseDto> HandleAsync(
        GetTreasuryLotsQuery query,
        CancellationToken cancellationToken = default)
        => repository.GetLotsAsync(query.OwnerType, query.Status, cancellationToken);
}
