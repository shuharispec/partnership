using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Infrastructure.Persistence;

public static class CapTableSeeder
{
    public static async Task SeedAsync(
        PartnershipDbContext dbContext,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        if (!await dbContext.CompanyEquities.AnyAsync(cancellationToken))
        {
            dbContext.CompanyEquities.Add(CompanyEquity.Create(100_000, now));
        }

        if (!await dbContext.CapTableEntries.AnyAsync(cancellationToken))
        {
            var seeds = new[]
            {
                ("Ana Paula Mendes", "11144477735", "ana.mendes@mirox.example.com", PartnerTier.Gold, PartnerStatus.Active, CapTablePartnerType.Ativo, 25_000L),
                ("Carlos Eduardo Silva", "52998224725", "carlos.silva@mirox.example.com", PartnerTier.Gold, PartnerStatus.Active, CapTablePartnerType.Ativo, 20_000L),
                ("Mariana Costa Ferreira", "15350946056", "mariana.ferreira@mirox.example.com", PartnerTier.Silver, PartnerStatus.Active, CapTablePartnerType.Eletivo, 12_000L),
                ("Rafael Augusto Lima", "28625587006", "rafael.lima@mirox.example.com", PartnerTier.Bronze, PartnerStatus.Pending, CapTablePartnerType.Eletivo, 8_000L)
            };

            foreach (var (name, taxIdRaw, emailRaw, tier, status, partnerType, quotas) in seeds)
            {
                var taxId = TaxId.Create(taxIdRaw);
                var partner = await dbContext.Partners
                    .FirstOrDefaultAsync(p => p.TaxId == taxId && p.DeletedAt == null, cancellationToken);

                if (partner is null)
                {
                    partner = Partner.Create(name, taxId, Email.Create(emailRaw), tier, now, status);
                    dbContext.Partners.Add(partner);
                }

                dbContext.CapTableEntries.Add(CapTableEntry.Create(partner.Id, partnerType, quotas, now));
            }
        }

        if (dbContext.ChangeTracker.HasChanges())
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Seeded initial Cap Table equity and partner quota entries.");
        }
    }
}
