using Microsoft.EntityFrameworkCore;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Treasury;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;
using Partnership.Domain.Treasury;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfTreasuryRepository(PartnershipDbContext dbContext) : ITreasuryRepository
{
    public async Task<TreasuryLotsResponseDto> GetLotsAsync(
        QuotaLotOwnerType? ownerType,
        QuotaLotStatus? status,
        CancellationToken cancellationToken = default)
    {
        var allLots = await (
            from lot in dbContext.QuotaLots.AsNoTracking()
            join partner in dbContext.Partners.AsNoTracking() on lot.PartnerId equals partner.Id into partnerGroup
            from partner in partnerGroup.DefaultIfEmpty()
            join user in dbContext.Users.AsNoTracking() on partner.UserId equals user.Id into userGroup
            from user in userGroup.DefaultIfEmpty()
            join person in dbContext.People.AsNoTracking() on user.PersonId equals person.Id into personGroup
            from person in personGroup.DefaultIfEmpty()
            orderby lot.AcquisitionDate descending, lot.CreatedAt descending
            select new
            {
                Lot = lot,
                PartnerName = person != null ? person.Name : null
            }).ToListAsync(cancellationToken);

        var activeAndExhausted = allLots
            .Where(x => x.Lot.Status != QuotaLotStatus.Cancelled)
            .Select(x => x.Lot)
            .ToList();

        var totalAuthorized = activeAndExhausted.Sum(l => l.TotalQuotas);
        var inTreasury = activeAndExhausted
            .Where(l => l.OwnerType == QuotaLotOwnerType.Treasury)
            .Sum(l => l.TotalQuotas);
        var distributed = activeAndExhausted
            .Where(l => l.OwnerType == QuotaLotOwnerType.Partner)
            .Sum(l => l.TotalQuotas);
        var treasuryAvailable = activeAndExhausted
            .Where(l => l.OwnerType == QuotaLotOwnerType.Treasury && l.Status == QuotaLotStatus.Active)
            .Sum(l => l.AvailableQuotas);

        var reservedByCampaigns = await GetReservedByActiveCampaignsAsync(cancellationToken);
        var reserved = activeAndExhausted.Sum(l => l.LockedQuotas + l.InNegotiationQuotas) + reservedByCampaigns;
        var unreservedTreasury = Math.Max(0L, treasuryAvailable - reservedByCampaigns);

        var campaignReservationsByLot = await GetCampaignReservationsByLotAsync(cancellationToken);

        var filteredDtos = allLots
            .Where(x => !ownerType.HasValue || x.Lot.OwnerType == ownerType.Value)
            .Where(x => !status.HasValue || x.Lot.Status == status.Value)
            .Select(x =>
            {
                var reservations = campaignReservationsByLot.GetValueOrDefault(x.Lot.Id, []);
                var lotReserved = reservations.Sum(r => r.RemainingQuotas);
                var freeQuotas = x.Lot.OwnerType == QuotaLotOwnerType.Treasury
                    ? Math.Max(0L, x.Lot.AvailableQuotas - lotReserved)
                    : x.Lot.AvailableQuotas;
                return MapToDto(x.Lot, x.PartnerName, null, lotReserved, freeQuotas, reservations);
            })
            .ToList();

        return new TreasuryLotsResponseDto(
            new TreasurySummaryDto(
                totalAuthorized,
                inTreasury,
                distributed,
                reserved,
                unreservedTreasury),
            filteredDtos);
    }

    public Task<QuotaLot?> GetLotByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => dbContext.QuotaLots.FirstOrDefaultAsync(l => l.Id == id, cancellationToken);

    public async Task<QuotaLotDto?> GetLotDtoByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var row = await (
            from lot in dbContext.QuotaLots.AsNoTracking()
            where lot.Id == id
            join partner in dbContext.Partners.AsNoTracking() on lot.PartnerId equals partner.Id into partnerGroup
            from partner in partnerGroup.DefaultIfEmpty()
            join user in dbContext.Users.AsNoTracking() on partner.UserId equals user.Id into userGroup
            from user in userGroup.DefaultIfEmpty()
            join person in dbContext.People.AsNoTracking() on user.PersonId equals person.Id into personGroup
            from person in personGroup.DefaultIfEmpty()
            select new { Lot = lot, PartnerName = person != null ? person.Name : null }
        ).FirstOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        var childLotIds = await dbContext.QuotaLots
            .AsNoTracking()
            .Where(l => l.ParentLotId == id)
            .OrderByDescending(l => l.CreatedAt)
            .Select(l => l.Id)
            .ToListAsync(cancellationToken);

        var reservationsByLot = await GetCampaignReservationsByLotAsync(cancellationToken);
        var reservations = reservationsByLot.GetValueOrDefault(row.Lot.Id, []);
        var lotReserved = reservations.Sum(r => r.RemainingQuotas);
        var freeQuotas = row.Lot.OwnerType == QuotaLotOwnerType.Treasury
            ? Math.Max(0L, row.Lot.AvailableQuotas - lotReserved)
            : row.Lot.AvailableQuotas;

        return MapToDto(row.Lot, row.PartnerName, childLotIds, lotReserved, freeQuotas, reservations);
    }

    public async Task<CompanyEquity> GetOrCreateCompanyEquityAsync(
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default)
    {
        var equity = await dbContext.CompanyEquities
            .OrderByDescending(e => e.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (equity is null)
        {
            equity = CompanyEquity.Create(0, utcNow);
            dbContext.CompanyEquities.Add(equity);
        }

        return equity;
    }

    public Task<long> GetTotalTreasuryAvailableAsync(CancellationToken cancellationToken = default)
        => dbContext.QuotaLots
            .AsNoTracking()
            .Where(l => l.OwnerType == QuotaLotOwnerType.Treasury && l.Status == QuotaLotStatus.Active)
            .SumAsync(l => l.AvailableQuotas, cancellationToken);

    public Task<long> GetLotReservedByCampaignsAsync(Guid lotId, CancellationToken cancellationToken = default)
        => (from cl in dbContext.CampaignLots.AsNoTracking()
            join c in dbContext.Campaigns.AsNoTracking() on cl.CampaignId equals c.Id
            where cl.QuotaLotId == lotId
                  && (c.Status == CampaignStatus.Draft || c.Status == CampaignStatus.Active)
            select cl.AllocatedQuotas - cl.ConsumedQuotas)
            .SumAsync(cancellationToken);

    private async Task<Dictionary<Guid, IReadOnlyList<CampaignLotReservationDto>>> GetCampaignReservationsByLotAsync(
        CancellationToken cancellationToken)
    {
        var rows = await (
            from cl in dbContext.CampaignLots.AsNoTracking()
            join c in dbContext.Campaigns.AsNoTracking() on cl.CampaignId equals c.Id
            where (c.Status == CampaignStatus.Draft || c.Status == CampaignStatus.Active)
                  && cl.AllocatedQuotas > cl.ConsumedQuotas
            orderby c.CreatedAt descending
            select new
            {
                cl.QuotaLotId,
                Reservation = new CampaignLotReservationDto(
                    c.Id,
                    c.Name,
                    c.Status.ToString(),
                    cl.AllocatedQuotas,
                    cl.ConsumedQuotas,
                    cl.AllocatedQuotas - cl.ConsumedQuotas)
            })
            .ToListAsync(cancellationToken);

        return rows
            .GroupBy(x => x.QuotaLotId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<CampaignLotReservationDto>)g.Select(x => x.Reservation).ToList());
    }

    public Task<long> GetReservedByActiveCampaignsAsync(CancellationToken cancellationToken = default)
        => dbContext.Campaigns
            .AsNoTracking()
            .Where(c => c.Status == CampaignStatus.Active)
            .SumAsync(c => c.RemainingQuotas, cancellationToken);

    public Task AddLotAsync(QuotaLot lot, CancellationToken cancellationToken = default)
        => dbContext.QuotaLots.AddAsync(lot, cancellationToken).AsTask();

    public async Task<PartnerHolderInfo?> GetPartnerHolderInfoAsync(
        Guid partnerId,
        CancellationToken cancellationToken = default)
    {
        var row = await (
            from partner in dbContext.Partners.AsNoTracking()
            where partner.Id == partnerId && partner.DeletedAt == null
            join user in dbContext.Users.AsNoTracking() on partner.UserId equals user.Id into userGroup
            from user in userGroup.DefaultIfEmpty()
            join person in dbContext.People.AsNoTracking() on user.PersonId equals person.Id into personGroup
            from person in personGroup.DefaultIfEmpty()
            select new
            {
                partner.Id,
                partner.Status,
                DisplayName = person != null ? person.Name : (user != null ? user.Email : null)
            }).FirstOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        return new PartnerHolderInfo(
            row.Id,
            string.IsNullOrWhiteSpace(row.DisplayName) ? "Partner" : row.DisplayName,
            row.Status == PartnerStatus.Active);
    }

    public async Task ApplyCapTableDeltaAsync(
        Guid partnerId,
        long delta,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default)
    {
        var entry = await dbContext.CapTableEntries
            .FirstOrDefaultAsync(e => e.PartnerId == partnerId, cancellationToken);

        if (delta > 0)
        {
            if (entry is null)
            {
                var created = CapTableEntry.Create(partnerId, CapTablePartnerType.Ativo, delta, utcNow);
                await dbContext.CapTableEntries.AddAsync(created, cancellationToken);
                return;
            }

            entry.AddQuotas(delta, utcNow);
            return;
        }

        if (delta < 0)
        {
            if (entry is null)
            {
                throw new Partnership.Domain.Common.DomainException(
                    "captable.insufficient_quotas",
                    $"Cannot remove {-delta} quotas because partner '{partnerId}' has no Cap Table entry.");
            }

            entry.RemoveQuotas(-delta, utcNow);
        }
    }

    public async Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConcurrencyConflictException(
                "The quota lot or company equity was modified concurrently. Please reload and try again.");
        }
    }

    private static QuotaLotDto MapToDto(
        QuotaLot lot,
        string? partnerName,
        IReadOnlyList<Guid>? childLotIds = null,
        long reservedByCampaigns = 0,
        long? freeQuotas = null,
        IReadOnlyList<CampaignLotReservationDto>? campaignReservations = null) => new(
        lot.Id,
        lot.OwnerType.ToString(),
        lot.PartnerId,
        partnerName,
        lot.TotalQuotas,
        lot.AvailableQuotas,
        lot.LockedQuotas,
        lot.InNegotiationQuotas,
        lot.UnitAccountingValue,
        lot.AcquisitionDate,
        lot.Origin.ToString(),
        lot.Status.ToString(),
        lot.Notes,
        lot.CreatedAt,
        lot.UpdatedAt,
        lot.ParentLotId,
        childLotIds,
        reservedByCampaigns,
        freeQuotas ?? Math.Max(0L, lot.AvailableQuotas - reservedByCampaigns),
        campaignReservations);
}
