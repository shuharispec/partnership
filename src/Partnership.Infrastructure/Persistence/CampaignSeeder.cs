using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Partnership.Domain.Campaigns;

namespace Partnership.Infrastructure.Persistence;

public static class CampaignSeeder
{
    public static async Task SeedAsync(
        PartnershipDbContext dbContext,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Campaigns.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;

        var active = Campaign.Create(
            name: "Expansão Societária 2026 — 2º Semestre",
            startDate: new DateOnly(2026, 12, 1),
            endDate: new DateOnly(2027, 2, 28),
            totalQuotas: 15_000,
            unitPrice: 12.50m,
            vestingMonths: 36,
            lockUpMonths: 12,
            utcNow: now,
            status: CampaignStatus.Active);

        var draft = Campaign.Create(
            name: "Retenção de Liderança Sênior 2027",
            startDate: new DateOnly(2027, 1, 15),
            endDate: new DateOnly(2027, 3, 31),
            totalQuotas: 10_000,
            unitPrice: 15.00m,
            vestingMonths: 48,
            lockUpMonths: 24,
            utcNow: now.AddMinutes(-5),
            status: CampaignStatus.Draft);

        dbContext.Campaigns.AddRange(active, draft);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Seeded initial Partnership Campaigns.");
    }
}
