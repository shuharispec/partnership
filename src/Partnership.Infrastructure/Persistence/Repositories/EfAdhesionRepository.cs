using Microsoft.EntityFrameworkCore;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.CapTable;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfAdhesionRepository(PartnershipDbContext dbContext) : IAdhesionRepository
{
    public Task<AdhesionRequest?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
        => dbContext.AdhesionRequests.FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

    public Task<AdhesionRequest?> GetPendingByCampaignAndPartnerAsync(
        Guid campaignId,
        Guid partnerId,
        CancellationToken cancellationToken = default)
        => dbContext.AdhesionRequests.FirstOrDefaultAsync(
            a => a.CampaignId == campaignId &&
                 a.PartnerId == partnerId &&
                 a.Status == AdhesionStatus.Pending,
            cancellationToken);

    public async Task AddAsync(AdhesionRequest request, CancellationToken cancellationToken = default)
        => await dbContext.AdhesionRequests.AddAsync(request, cancellationToken);

    public async Task AddOrUpdateCapTableQuotasAsync(
        Guid partnerId,
        long quotas,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default)
    {
        var entry = await dbContext.CapTableEntries
            .FirstOrDefaultAsync(e => e.PartnerId == partnerId, cancellationToken);

        if (entry is null)
        {
            var created = CapTableEntry.Create(partnerId, CapTablePartnerType.Ativo, quotas, utcNow);
            await dbContext.CapTableEntries.AddAsync(created, cancellationToken);
            return;
        }

        entry.AddQuotas(quotas, utcNow);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        => dbContext.SaveChangesAsync(cancellationToken);

    public async Task<AdhesionQueueSummaryDto> GetQueueAsync(
        string? status,
        Guid? campaignId,
        string? search,
        CancellationToken cancellationToken = default)
    {
        var allRows = await (
            from adhesion in dbContext.AdhesionRequests.AsNoTracking()
            join campaign in dbContext.Campaigns.AsNoTracking() on adhesion.CampaignId equals campaign.Id
            select new { Adhesion = adhesion, Campaign = campaign })
            .ToListAsync(cancellationToken);

        var pendingCount = allRows.Count(r => r.Adhesion.Status == AdhesionStatus.Pending);
        var approvedCount = allRows.Count(r => r.Adhesion.Status == AdhesionStatus.Approved);
        var rejectedCount = allRows.Count(r => r.Adhesion.Status == AdhesionStatus.Rejected);
        var pendingQuotas = allRows
            .Where(r => r.Adhesion.Status == AdhesionStatus.Pending)
            .Sum(r => r.Adhesion.RequestedQuotas);
        var pendingAmount = allRows
            .Where(r => r.Adhesion.Status == AdhesionStatus.Pending)
            .Sum(r => r.Adhesion.TotalAmount);

        var filtered = allRows.AsEnumerable();

        if (!string.IsNullOrWhiteSpace(status) &&
            !string.Equals(status.Trim(), "All", StringComparison.OrdinalIgnoreCase) &&
            Enum.TryParse<AdhesionStatus>(status.Trim(), ignoreCase: true, out var parsedStatus))
        {
            filtered = filtered.Where(r => r.Adhesion.Status == parsedStatus);
        }

        if (campaignId.HasValue && campaignId.Value != Guid.Empty)
        {
            filtered = filtered.Where(r => r.Adhesion.CampaignId == campaignId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            filtered = filtered.Where(r =>
                r.Adhesion.PartnerName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                r.Campaign.Name.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        var ordered = filtered
            .OrderBy(r => r.Adhesion.Status == AdhesionStatus.Pending ? 0 : 1)
            .ThenBy(r => r.Adhesion.Status == AdhesionStatus.Pending ? r.Adhesion.CreatedAt : DateTimeOffset.MaxValue)
            .ThenByDescending(r => r.Adhesion.UpdatedAt)
            .Select(r => AdhesionQueueItemDto.FromEntities(r.Adhesion, r.Campaign))
            .ToList();

        return new AdhesionQueueSummaryDto(
            pendingCount,
            approvedCount,
            rejectedCount,
            pendingQuotas,
            pendingAmount,
            ordered);
    }

    public async Task<CampaignDetailDto?> GetCampaignDetailAsync(
        Guid campaignId,
        Guid? partnerId,
        CancellationToken cancellationToken = default)
    {
        var campaign = await dbContext.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId, cancellationToken);

        if (campaign is null)
        {
            return null;
        }

        var equity = await dbContext.CompanyEquities
            .AsNoTracking()
            .OrderByDescending(e => e.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        var totalAuthorized = equity?.TotalAuthorized ?? 100_000L;

        var partnerCurrentQuotas = 0L;
        AdhesionRequestDto? pending = null;

        if (partnerId.HasValue)
        {
            partnerCurrentQuotas = await dbContext.CapTableEntries
                .AsNoTracking()
                .Where(e => e.PartnerId == partnerId.Value)
                .SumAsync(e => (long?)e.Quotas, cancellationToken) ?? 0L;

            pending = await dbContext.AdhesionRequests
                .AsNoTracking()
                .Where(a => a.CampaignId == campaignId &&
                            a.PartnerId == partnerId.Value &&
                            a.Status == AdhesionStatus.Pending)
                .OrderByDescending(a => a.CreatedAt)
                .Select(a => AdhesionRequestDto.FromEntity(a))
                .FirstOrDefaultAsync(cancellationToken);
        }

        var boundLots = await (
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

        return new CampaignDetailDto(
            CampaignDto.FromEntity(campaign, boundLots),
            totalAuthorized,
            partnerCurrentQuotas,
            pending);
    }
}
