using Microsoft.EntityFrameworkCore;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;
using Partnership.Domain.Treasury;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfCampaignRepository(PartnershipDbContext dbContext)
    : ICampaignRepository, ICampaignReadRepository
{
    public Task<Campaign?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => dbContext.Campaigns.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

    public async Task AddAsync(Campaign campaign, CancellationToken cancellationToken = default)
        => await dbContext.Campaigns.AddAsync(campaign, cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        => dbContext.SaveChangesAsync(cancellationToken);

    public async Task<long> GetAvailableTreasuryQuotasAsync(
        Guid? excludeCampaignId = null,
        CancellationToken cancellationToken = default)
    {
        var equity = await dbContext.CompanyEquities
            .AsNoTracking()
            .OrderByDescending(e => e.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        var totalAuthorized = equity?.TotalAuthorized ?? 100_000L;

        var distributed = await dbContext.CapTableEntries
            .AsNoTracking()
            .SumAsync(e => (long?)e.Quotas, cancellationToken) ?? 0L;

        var reservedQuery = dbContext.Campaigns
            .AsNoTracking()
            .Where(c => c.Status == CampaignStatus.Draft || c.Status == CampaignStatus.Active);

        if (excludeCampaignId.HasValue)
        {
            reservedQuery = reservedQuery.Where(c => c.Id != excludeCampaignId.Value);
        }

        var reserved = await reservedQuery
            .SumAsync(c => (long?)c.RemainingQuotas, cancellationToken) ?? 0L;

        return Math.Max(0L, totalAuthorized - distributed - reserved);
    }

    public async Task<CampaignsSummaryDto> GetSummaryAsync(
        string? search = null,
        CampaignStatus? status = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Campaigns.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.ToLower();
            query = query.Where(c => c.Name.ToLower().Contains(term));
        }

        if (status.HasValue)
        {
            query = query.Where(c => c.Status == status.Value);
        }

        var items = await query
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(cancellationToken);

        var campaignIds = items.Select(c => c.Id).ToList();
        var boundCounts = campaignIds.Count == 0
            ? new Dictionary<Guid, int>()
            : await dbContext.CampaignLots
                .AsNoTracking()
                .Where(cl => campaignIds.Contains(cl.CampaignId))
                .GroupBy(cl => cl.CampaignId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);

        var dtos = items
            .Select(c =>
            {
                var count = boundCounts.GetValueOrDefault(c.Id, 0);
                return new CampaignDto(
                    c.Id,
                    c.Name,
                    c.StartDate,
                    c.EndDate,
                    c.TotalQuotas,
                    c.RemainingQuotas,
                    c.UnitPrice,
                    c.VestingMonths,
                    c.LockUpMonths,
                    c.Status.ToString(),
                    IsLotBound: count > 0,
                    BoundLotCount: count);
            })
            .ToList();

        var available = await GetAvailableTreasuryQuotasAsync(null, cancellationToken);

        return new CampaignsSummaryDto(dtos, available);
    }

    public async Task<IReadOnlyList<CampaignBoundLotDto>> ReplaceLotBindingsAsync(
        Guid campaignId,
        long totalQuotas,
        IReadOnlyList<CampaignLotAllocationInput>? lotAllocations,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default)
    {
        var existing = await dbContext.CampaignLots
            .Where(cl => cl.CampaignId == campaignId)
            .ToListAsync(cancellationToken);

        if (existing.Count > 0)
        {
            dbContext.CampaignLots.RemoveRange(existing);
        }

        if (lotAllocations is null || lotAllocations.Count == 0)
        {
            return [];
        }

        var sum = lotAllocations.Sum(x => x.AllocatedQuotas);
        if (sum != totalQuotas)
        {
            throw new DomainException(
                "campaign.lot_allocation_mismatch",
                $"Bound lot allocations ({sum}) must equal campaign total quotas ({totalQuotas}).");
        }

        var lotIds = lotAllocations.Select(x => x.LotId).Distinct().ToList();
        var lots = await dbContext.QuotaLots
            .AsNoTracking()
            .Where(l => lotIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        var reservedByLot = await (
            from cl in dbContext.CampaignLots.AsNoTracking()
            join c in dbContext.Campaigns.AsNoTracking() on cl.CampaignId equals c.Id
            where cl.CampaignId != campaignId
                  && lotIds.Contains(cl.QuotaLotId)
                  && (c.Status == CampaignStatus.Draft || c.Status == CampaignStatus.Active)
            group cl by cl.QuotaLotId into g
            select new
            {
                LotId = g.Key,
                Reserved = g.Sum(x => x.AllocatedQuotas - x.ConsumedQuotas)
            })
            .ToDictionaryAsync(x => x.LotId, x => x.Reserved, cancellationToken);

        var result = new List<CampaignBoundLotDto>(lotAllocations.Count);
        foreach (var item in lotAllocations)
        {
            if (!lots.TryGetValue(item.LotId, out var lot) || lot.OwnerType != QuotaLotOwnerType.Treasury)
            {
                throw new DomainException(
                    "campaign.lot_not_treasury",
                    $"Quota lot {item.LotId} is not a Treasury lot.");
            }

            if (lot.Status != QuotaLotStatus.Active)
            {
                throw new DomainException(
                    "campaign.lot_not_active",
                    $"Quota lot {item.LotId} is not Active.");
            }

            var reserved = reservedByLot.GetValueOrDefault(lot.Id, 0L);
            var lotFree = Math.Max(0L, lot.AvailableQuotas - reserved);
            if (item.AllocatedQuotas > lotFree)
            {
                throw new DomainException(
                    "campaign.lot_insufficient_free",
                    $"Quota lot {lot.Id} only has {lotFree} free quotas available.");
            }

            var entity = CampaignLot.Create(campaignId, lot.Id, item.AllocatedQuotas, utcNow);
            await dbContext.CampaignLots.AddAsync(entity, cancellationToken);

            result.Add(new CampaignBoundLotDto(
                lot.Id,
                lot.Origin.ToString(),
                lot.AcquisitionDate,
                entity.AllocatedQuotas,
                entity.ConsumedQuotas,
                entity.RemainingQuotas));
        }

        return result;
    }

    public async Task ValidateBoundLotsForPublishAsync(Guid campaignId, CancellationToken cancellationToken = default)
    {
        var bindings = await dbContext.CampaignLots
            .AsNoTracking()
            .Where(cl => cl.CampaignId == campaignId)
            .ToListAsync(cancellationToken);

        if (bindings.Count == 0)
        {
            return;
        }

        var lotIds = bindings.Select(b => b.QuotaLotId).ToList();
        var lots = await dbContext.QuotaLots
            .AsNoTracking()
            .Where(l => lotIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        var reservedByLot = await (
            from cl in dbContext.CampaignLots.AsNoTracking()
            join c in dbContext.Campaigns.AsNoTracking() on cl.CampaignId equals c.Id
            where cl.CampaignId != campaignId
                  && lotIds.Contains(cl.QuotaLotId)
                  && (c.Status == CampaignStatus.Draft || c.Status == CampaignStatus.Active)
            group cl by cl.QuotaLotId into g
            select new
            {
                LotId = g.Key,
                Reserved = g.Sum(x => x.AllocatedQuotas - x.ConsumedQuotas)
            })
            .ToDictionaryAsync(x => x.LotId, x => x.Reserved, cancellationToken);

        foreach (var binding in bindings)
        {
            if (!lots.TryGetValue(binding.QuotaLotId, out var lot) || lot.OwnerType != QuotaLotOwnerType.Treasury)
            {
                throw new DomainException(
                    "campaign.lot_not_treasury",
                    $"Quota lot {binding.QuotaLotId} is not a Treasury lot.");
            }

            if (lot.Status != QuotaLotStatus.Active)
            {
                throw new DomainException(
                    "campaign.lot_not_active",
                    $"Quota lot {binding.QuotaLotId} is not Active.");
            }

            var lotFree = Math.Max(0L, lot.AvailableQuotas - reservedByLot.GetValueOrDefault(lot.Id, 0L));
            if (binding.RemainingQuotas > lotFree)
            {
                throw new DomainException(
                    "campaign.lot_insufficient_free",
                    $"Quota lot {lot.Id} only has {lotFree} free quotas available.");
            }
        }
    }

    public async Task<IReadOnlyList<CampaignBoundLotDto>> GetBoundLotsAsync(
        Guid campaignId,
        CancellationToken cancellationToken = default)
    {
        return await (
            from cl in dbContext.CampaignLots.AsNoTracking()
            join l in dbContext.QuotaLots.AsNoTracking() on cl.QuotaLotId equals l.Id
            where cl.CampaignId == campaignId
            orderby l.AcquisitionDate, l.CreatedAt
            select new CampaignBoundLotDto(
                l.Id,
                l.Origin.ToString(),
                l.AcquisitionDate,
                cl.AllocatedQuotas,
                cl.ConsumedQuotas,
                cl.AllocatedQuotas - cl.ConsumedQuotas))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SettledLotSlice>> SettleAdhesionLotsAsync(
        Guid campaignId,
        Guid partnerId,
        long quantity,
        decimal unitPrice,
        string campaignName,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default)
    {
        if (!await dbContext.QuotaLots.AnyAsync(cancellationToken))
        {
            return [];
        }

        var approvalDate = DateOnly.FromDateTime(utcNow.UtcDateTime);
        var slices = new List<SettledLotSlice>();
        var remaining = quantity;

        var boundBindings = await (
            from cl in dbContext.CampaignLots
            join l in dbContext.QuotaLots on cl.QuotaLotId equals l.Id
            where cl.CampaignId == campaignId
            orderby l.AcquisitionDate, l.CreatedAt
            select new { Binding = cl, Lot = l })
            .ToListAsync(cancellationToken);

        if (boundBindings.Count > 0)
        {
            foreach (var item in boundBindings)
            {
                if (remaining <= 0)
                {
                    break;
                }

                if (item.Binding.RemainingQuotas <= 0 || item.Lot.Status != QuotaLotStatus.Active || item.Lot.AvailableQuotas <= 0)
                {
                    continue;
                }

                var slice = Math.Min(remaining, Math.Min(item.Binding.RemainingQuotas, item.Lot.AvailableQuotas));
                item.Binding.Consume(slice, utcNow);
                var childLot = item.Lot.SettleToPartner(
                    slice,
                    partnerId,
                    unitPrice,
                    approvalDate,
                    $"Adhesion settlement for campaign '{campaignName}'",
                    utcNow);

                await dbContext.QuotaLots.AddAsync(childLot, cancellationToken);
                slices.Add(new SettledLotSlice(item.Lot.Id, childLot.Id, slice));
                remaining -= slice;
            }

            if (remaining > 0)
            {
                throw new DomainException(
                    "campaign.lot_insufficient_free",
                    $"Bound Treasury lots do not have enough available quotas to settle {quantity} quotas.");
            }

            return slices;
        }

        // Unbound campaign: settle FIFO against unreserved Treasury lots
        var treasuryLots = await dbContext.QuotaLots
            .Where(l => l.OwnerType == QuotaLotOwnerType.Treasury && l.Status == QuotaLotStatus.Active && l.AvailableQuotas > 0)
            .OrderBy(l => l.AcquisitionDate)
            .ThenBy(l => l.CreatedAt)
            .ToListAsync(cancellationToken);

        var reservedByLot = await (
            from cl in dbContext.CampaignLots.AsNoTracking()
            join c in dbContext.Campaigns.AsNoTracking() on cl.CampaignId equals c.Id
            where c.Status == CampaignStatus.Draft || c.Status == CampaignStatus.Active
            group cl by cl.QuotaLotId into g
            select new { LotId = g.Key, Reserved = g.Sum(x => x.AllocatedQuotas - x.ConsumedQuotas) })
            .ToDictionaryAsync(x => x.LotId, x => x.Reserved, cancellationToken);

        foreach (var lot in treasuryLots)
        {
            if (remaining <= 0)
            {
                break;
            }

            var lotFree = Math.Max(0L, lot.AvailableQuotas - reservedByLot.GetValueOrDefault(lot.Id, 0L));
            if (lotFree <= 0)
            {
                continue;
            }

            var slice = Math.Min(remaining, lotFree);
            var childLot = lot.SettleToPartner(
                slice,
                partnerId,
                unitPrice,
                approvalDate,
                $"Unbound FIFO adhesion settlement for campaign '{campaignName}'",
                utcNow);

            await dbContext.QuotaLots.AddAsync(childLot, cancellationToken);
            slices.Add(new SettledLotSlice(lot.Id, childLot.Id, slice));
            remaining -= slice;
        }

        if (remaining > 0)
        {
            throw new DomainException(
                "treasury.insufficient_unreserved",
                $"Unreserved Treasury lots do not have enough capacity to settle {quantity} quotas.");
        }

        return slices;
    }
}
