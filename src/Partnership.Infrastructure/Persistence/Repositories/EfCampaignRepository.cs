using Microsoft.EntityFrameworkCore;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Ports;
using Partnership.Domain.Campaigns;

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
            .Select(c => CampaignDto.FromEntity(c))
            .ToListAsync(cancellationToken);

        var available = await GetAvailableTreasuryQuotasAsync(null, cancellationToken);

        return new CampaignsSummaryDto(items, available);
    }
}
