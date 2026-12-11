using Partnership.Domain.CapTable;
using Partnership.Domain.Treasury;

namespace Partnership.Application.Treasury.Ports;

public interface ITreasuryRepository
{
    Task<TreasuryLotsResponseDto> GetLotsAsync(
        QuotaLotOwnerType? ownerType,
        QuotaLotStatus? status,
        CancellationToken cancellationToken = default);

    Task<QuotaLot?> GetLotByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<QuotaLotDto?> GetLotDtoByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<CompanyEquity> GetOrCreateCompanyEquityAsync(
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default);

    Task<long> GetTotalTreasuryAvailableAsync(CancellationToken cancellationToken = default);

    Task<long> GetReservedByActiveCampaignsAsync(CancellationToken cancellationToken = default);
    Task<long> GetLotReservedByCampaignsAsync(Guid lotId, CancellationToken cancellationToken = default);

    Task AddLotAsync(QuotaLot lot, CancellationToken cancellationToken = default);

    Task<PartnerHolderInfo?> GetPartnerHolderInfoAsync(Guid partnerId, CancellationToken cancellationToken = default);

    Task ApplyCapTableDeltaAsync(
        Guid partnerId,
        long delta,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
