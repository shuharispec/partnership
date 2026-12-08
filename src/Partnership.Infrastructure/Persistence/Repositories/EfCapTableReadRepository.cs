using Microsoft.EntityFrameworkCore;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Ports;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfCapTableReadRepository(PartnershipDbContext dbContext) : ICapTableReadRepository
{
    public async Task<CapTableSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var equity = await dbContext.CompanyEquities
            .AsNoTracking()
            .OrderByDescending(e => e.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        var totalAuthorized = equity?.TotalAuthorized ?? 100_000L;

        var rows = await (
            from entry in dbContext.CapTableEntries.AsNoTracking()
            join partner in dbContext.Partners.AsNoTracking() on entry.PartnerId equals partner.Id
            join user in dbContext.Users.AsNoTracking() on partner.UserId equals user.Id
            join person in dbContext.People.AsNoTracking() on user.PersonId equals person.Id
            where partner.DeletedAt == null && person.DeletedAt == null
            orderby entry.Quotas descending
            select new
            {
                entry.PartnerId,
                person.Name,
                PartnerType = entry.PartnerType.ToString(),
                entry.Quotas,
                Status = partner.Status.ToString()
            }).ToListAsync(cancellationToken);

        var distributed = rows.Sum(r => r.Quotas);
        var inTreasury = Math.Max(0L, totalAuthorized - distributed);

        var entries = rows
            .Select(r => new CapTableEntryDto(
                r.PartnerId,
                r.Name,
                r.PartnerType,
                r.Quotas,
                totalAuthorized > 0
                    ? Math.Round((decimal)r.Quotas / totalAuthorized * 100m, 2, MidpointRounding.AwayFromZero)
                    : 0m,
                r.Status))
            .ToList();

        return new CapTableSummaryDto(
            totalAuthorized,
            inTreasury,
            distributed,
            entries);
    }
}
