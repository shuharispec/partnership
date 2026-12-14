using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Partnership.Application.Auth;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.Treasury;
using Partnership.Domain.ValueObjects;
using Partnership.Infrastructure.Auth;

namespace Partnership.Infrastructure.Persistence;

public static class CapTableSeeder
{
    public static async Task SeedAsync(
        PartnershipDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole<Guid>> roleManager,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        if (!await dbContext.CompanyEquities.AnyAsync(cancellationToken))
        {
            dbContext.CompanyEquities.Add(CompanyEquity.Create(100_000, now));
        }

        if (!await roleManager.RoleExistsAsync(AppRoles.Partner))
        {
            await roleManager.CreateAsync(new IdentityRole<Guid>(AppRoles.Partner));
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
                var email = Email.Create(emailRaw);

                var person = await dbContext.People
                    .FirstOrDefaultAsync(p => p.TaxId == taxId && p.DeletedAt == null, cancellationToken);

                if (person is null)
                {
                    person = Person.Create(name, taxId, email, now);
                    dbContext.People.Add(person);
                    await dbContext.SaveChangesAsync(cancellationToken);
                }

                var user = await dbContext.Users
                    .FirstOrDefaultAsync(u => u.PersonId == person.Id, cancellationToken);

                if (user is null)
                {
                    user = new ApplicationUser
                    {
                        Id = Guid.NewGuid(),
                        UserName = email.Value,
                        Email = email.Value,
                        EmailConfirmed = true,
                        FullName = name,
                        PersonId = person.Id
                    };

                    await userManager.CreateAsync(user, $"Seed!{taxIdRaw[..6]}Aa");
                    await userManager.AddToRoleAsync(user, AppRoles.Partner);
                }

                var partner = await dbContext.Partners
                    .FirstOrDefaultAsync(p => p.UserId == user.Id && p.DeletedAt == null, cancellationToken);

                if (partner is null)
                {
                    partner = Partner.Create(user.Id, tier, now, status);
                    dbContext.Partners.Add(partner);
                    await dbContext.SaveChangesAsync(cancellationToken);
                }

                dbContext.CapTableEntries.Add(CapTableEntry.Create(partner.Id, partnerType, quotas, now));
            }
        }

        if (dbContext.ChangeTracker.HasChanges())
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Seeded initial Cap Table equity and partner quota entries.");
        }

        if (!await dbContext.QuotaLots.AnyAsync(cancellationToken))
        {
            var today = DateOnly.FromDateTime(now.UtcDateTime);
            var equity = await dbContext.CompanyEquities
                .AsNoTracking()
                .OrderByDescending(e => e.UpdatedAt)
                .FirstOrDefaultAsync(cancellationToken);
            var capTableRows = await dbContext.CapTableEntries
                .AsNoTracking()
                .Where(e => e.Quotas > 0)
                .ToListAsync(cancellationToken);

            foreach (var entry in capTableRows)
            {
                dbContext.QuotaLots.Add(QuotaLot.CreatePartnerLot(
                    entry.PartnerId,
                    entry.Quotas,
                    unitAccountingValue: 10.00m,
                    acquisitionDate: today,
                    origin: QuotaLotOrigin.Founding,
                    notes: "Alocação inicial de sócio semeada a partir do Quadro Societário.",
                    utcNow: now));
            }

            var distributed = capTableRows.Sum(e => e.Quotas);
            var treasuryBalance = Math.Max(0L, (equity?.TotalAuthorized ?? 0L) - distributed);
            if (treasuryBalance > 0)
            {
                dbContext.QuotaLots.Add(QuotaLot.CreateTreasuryIntake(
                    treasuryBalance,
                    unitAccountingValue: 10.00m,
                    acquisitionDate: today,
                    origin: QuotaLotOrigin.Founding,
                    notes: "Estoque inicial de fundação em Tesouraria.",
                    utcNow: now));
            }

            if (dbContext.ChangeTracker.HasChanges())
            {
                await dbContext.SaveChangesAsync(cancellationToken);
                logger.LogInformation("Seeded initial QuotaLots from Cap Table baseline.");
            }
        }

        if (!await dbContext.CapTableLedgerEntries.AnyAsync(cancellationToken))
        {
            var equity = await dbContext.CompanyEquities
                .AsNoTracking()
                .OrderByDescending(e => e.UpdatedAt)
                .FirstOrDefaultAsync(cancellationToken);

            var totalAuthorized = equity?.TotalAuthorized ?? 0L;
            if (totalAuthorized > 0)
            {
                var foundingLot = await dbContext.QuotaLots
                    .AsNoTracking()
                    .Where(l => l.OwnerType == QuotaLotOwnerType.Treasury)
                    .OrderBy(l => l.CreatedAt)
                    .FirstOrDefaultAsync(cancellationToken);

                var capTableRows = await dbContext.CapTableEntries
                    .AsNoTracking()
                    .Where(e => e.Quotas > 0)
                    .OrderByDescending(e => e.Quotas)
                    .ToListAsync(cancellationToken);

                var foundingAt = now.AddDays(-60);
                var foundingDate = DateOnly.FromDateTime(foundingAt.UtcDateTime);

                dbContext.CapTableLedgerEntries.Add(CapTableLedgerEntry.CreateIntake(
                    targetLotId: foundingLot?.Id,
                    quantity: totalAuthorized,
                    unitValue: foundingLot?.UnitAccountingValue ?? 10.00m,
                    effectiveDate: foundingLot?.AcquisitionDate ?? foundingDate,
                    actorUserId: null,
                    actorDisplayName: "Carga Inicial do Sistema",
                    totalAuthorizedBefore: 0L,
                    distributedBefore: 0L,
                    notes: "Linha de base inicial de capital autorizado registrada no livro-razão.",
                    occurredAt: foundingAt,
                    referenceType: "SeedBaseline",
                    referenceId: foundingLot?.Id));

                long runningDistributed = 0L;
                for (var i = 0; i < capTableRows.Count; i++)
                {
                    var row = capTableRows[i];
                    var allocationAt = now.AddDays(-Math.Max(5, 45 - (i * 10)));
                    dbContext.CapTableLedgerEntries.Add(CapTableLedgerEntry.CreateAdhesionAllocation(
                        partnerId: row.PartnerId,
                        adhesionId: row.Id,
                        quantity: row.Quotas,
                        unitValue: 10.00m,
                        actorUserId: null,
                        actorDisplayName: "Carga Inicial do Sistema",
                        totalAuthorizedBefore: totalAuthorized,
                        distributedBefore: runningDistributed,
                        notes: "Alocação inicial de cotas do sócio registrada a partir da linha de base do Quadro Societário.",
                        occurredAt: allocationAt,
                        referenceType: "SeedBaseline"));
                    runningDistributed += row.Quotas;
                }

                await dbContext.SaveChangesAsync(cancellationToken);
                logger.LogInformation("Seeded initial CapTableLedgerEntries baseline ({Count} entries).", 1 + capTableRows.Count);
            }
        }

        await ReconcilePartnerLotsAsync(dbContext, now, logger, cancellationToken);
    }

    private static async Task ReconcilePartnerLotsAsync(
        PartnershipDbContext dbContext,
        DateTimeOffset now,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        var capEntries = await dbContext.CapTableEntries
            .AsNoTracking()
            .Where(e => e.Quotas > 0)
            .ToListAsync(cancellationToken);

        if (capEntries.Count == 0)
        {
            return;
        }

        var partnerLotTotals = await dbContext.QuotaLots
            .AsNoTracking()
            .Where(l => l.OwnerType == QuotaLotOwnerType.Partner && l.PartnerId != null && l.Status != QuotaLotStatus.Cancelled)
            .GroupBy(l => l.PartnerId!.Value)
            .Select(g => new { PartnerId = g.Key, Total = g.Sum(x => x.TotalQuotas) })
            .ToDictionaryAsync(x => x.PartnerId, x => x.Total, cancellationToken);

        var gaps = capEntries
            .Select(e => new
            {
                e.PartnerId,
                Gap = e.Quotas - partnerLotTotals.GetValueOrDefault(e.PartnerId, 0L)
            })
            .Where(x => x.Gap > 0)
            .ToList();

        if (gaps.Count == 0)
        {
            return;
        }

        var treasuryLots = await dbContext.QuotaLots
            .Where(l => l.OwnerType == QuotaLotOwnerType.Treasury && l.Status == QuotaLotStatus.Active && l.AvailableQuotas > 0)
            .OrderBy(l => l.AcquisitionDate)
            .ThenBy(l => l.CreatedAt)
            .ToListAsync(cancellationToken);

        var createdCount = 0;
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        foreach (var item in gaps)
        {
            var remaining = item.Gap;
            foreach (var sourceLot in treasuryLots)
            {
                if (remaining <= 0)
                {
                    break;
                }

                if (sourceLot.Status != QuotaLotStatus.Active || sourceLot.AvailableQuotas <= 0)
                {
                    continue;
                }

                var slice = Math.Min(remaining, sourceLot.AvailableQuotas);
                var childLot = sourceLot.SettleToPartner(
                    slice,
                    item.PartnerId,
                    sourceLot.UnitAccountingValue,
                    today,
                    $"Reconciliação histórica do Quadro Societário para o sócio {item.PartnerId}.",
                    now,
                    overrideOrigin: QuotaLotOrigin.Adjustment);

                dbContext.QuotaLots.Add(childLot);
                remaining -= slice;
                createdCount++;
            }
        }

        if (createdCount > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Reconciled {Count} Partner quota lot(s) from Cap Table gaps.", createdCount);
        }
    }
}
