using Microsoft.EntityFrameworkCore;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.ValueObjects;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfAdhesionRepository(PartnershipDbContext dbContext) : IAdhesionRepository
{
    public Task<AdhesionRequest?> GetPendingByCampaignAndUserAsync(
        Guid campaignId,
        string userId,
        CancellationToken cancellationToken = default)
        => dbContext.AdhesionRequests.FirstOrDefaultAsync(
            a => a.CampaignId == campaignId &&
                 a.UserId == userId &&
                 a.Status == AdhesionStatus.Pending,
            cancellationToken);

    public async Task AddAsync(AdhesionRequest request, CancellationToken cancellationToken = default)
        => await dbContext.AdhesionRequests.AddAsync(request, cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        => dbContext.SaveChangesAsync(cancellationToken);

    public async Task<CampaignDetailDto?> GetCampaignDetailAsync(
        Guid campaignId,
        string userId,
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
        if (Email.IsValid(userId))
        {
            var partnerEmail = Email.Create(userId);
            partnerCurrentQuotas = await (
                from entry in dbContext.CapTableEntries.AsNoTracking()
                join partner in dbContext.Partners.AsNoTracking() on entry.PartnerId equals partner.Id
                where partner.Email == partnerEmail
                select (long?)entry.Quotas
            ).SumAsync(cancellationToken) ?? 0L;
        }

        var pending = await dbContext.AdhesionRequests
            .AsNoTracking()
            .Where(a => a.CampaignId == campaignId &&
                        a.UserId == userId &&
                        a.Status == AdhesionStatus.Pending)
            .OrderByDescending(a => a.CreatedAt)
            .Select(a => AdhesionRequestDto.FromEntity(a))
            .FirstOrDefaultAsync(cancellationToken);

        return new CampaignDetailDto(
            CampaignDto.FromEntity(campaign),
            totalAuthorized,
            partnerCurrentQuotas,
            pending);
    }
}
