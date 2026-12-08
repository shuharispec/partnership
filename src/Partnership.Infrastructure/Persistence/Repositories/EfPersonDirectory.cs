using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Partnership.Application.Auth;
using Partnership.Application.People;
using Partnership.Application.People.Ports;
using Partnership.Infrastructure.Auth;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfPersonDirectory(
    PartnershipDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager) : IPersonDirectory
{
    public async Task<IReadOnlyList<PersonSummaryDto>> GetPeopleAsync(
        bool? promotedOnly = null,
        CancellationToken cancellationToken = default)
    {
        var rows = await (
            from person in dbContext.People.AsNoTracking()
            join user in dbContext.Users.AsNoTracking() on person.Id equals user.PersonId
            join partner in dbContext.Partners.AsNoTracking() on user.Id equals partner.UserId into partnerGroup
            from partner in partnerGroup.DefaultIfEmpty()
            orderby person.CreatedAt descending
            select new
            {
                person.Id,
                person.Name,
                TaxId = person.TaxId.Value,
                Email = person.Email.Value,
                UserId = user.Id,
                PartnerId = partner != null ? (Guid?)partner.Id : null
            }).ToListAsync(cancellationToken);

        var filtered = promotedOnly switch
        {
            true => rows.Where(r => r.PartnerId.HasValue),
            false => rows.Where(r => !r.PartnerId.HasValue),
            null => rows
        };

        var userIds = filtered.Select(r => r.UserId).ToList();
        var roleLookup = await (
            from ur in dbContext.UserRoles.AsNoTracking()
            join r in dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
            where userIds.Contains(ur.UserId) && r.Name != null
            select new { ur.UserId, RoleName = r.Name! }
        ).ToListAsync(cancellationToken);

        var rolesByUser = roleLookup
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<string>)g.Select(x => x.RoleName).Distinct().ToArray());

        return filtered
            .Select(r => new PersonSummaryDto(
                r.Id,
                r.Name,
                r.TaxId,
                r.Email,
                r.UserId,
                rolesByUser.GetValueOrDefault(r.UserId, []),
                r.PartnerId))
            .ToList();
    }

    public async Task<PersonSummaryDto?> PromoteToAdminAsync(
        Guid personId,
        CancellationToken cancellationToken = default)
    {
        var person = await dbContext.People.FirstOrDefaultAsync(p => p.Id == personId, cancellationToken);
        if (person is null)
        {
            return null;
        }

        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.PersonId == personId, cancellationToken);
        if (user is null)
        {
            return null;
        }

        if (!await roleManager.RoleExistsAsync(AppRoles.Admin))
        {
            await roleManager.CreateAsync(new IdentityRole<Guid>(AppRoles.Admin));
        }

        if (!await userManager.IsInRoleAsync(user, AppRoles.Admin))
        {
            await userManager.AddToRoleAsync(user, AppRoles.Admin);
        }

        var roles = (await userManager.GetRolesAsync(user)).ToArray();
        var partnerId = await dbContext.Partners
            .AsNoTracking()
            .Where(p => p.UserId == user.Id && p.DeletedAt == null)
            .Select(p => (Guid?)p.Id)
            .FirstOrDefaultAsync(cancellationToken);

        return new PersonSummaryDto(
            person.Id,
            person.Name,
            person.TaxId.Value,
            person.Email.Value,
            user.Id,
            roles,
            partnerId);
    }
}
