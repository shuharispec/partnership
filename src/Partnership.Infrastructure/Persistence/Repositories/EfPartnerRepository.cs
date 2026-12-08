using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Partnership.Application.Auth;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;
using Partnership.Infrastructure.Auth;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfPartnerRepository(
    PartnershipDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager) : IPartnerRepository
{
    public Task<Partner?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return dbContext.Partners.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
    }

    public async Task<RegisteredPersonAccount?> GetPersonByIdAsync(
        Guid personId,
        CancellationToken cancellationToken)
    {
        var row = await (
            from person in dbContext.People
            join user in dbContext.Users on person.Id equals user.PersonId
            where person.Id == personId
            select new { Person = person, UserId = user.Id }
        ).FirstOrDefaultAsync(cancellationToken);

        return row is null ? null : new RegisteredPersonAccount(row.Person, row.UserId);
    }

    public async Task<Person?> GetPersonByPartnerIdAsync(
        Guid partnerId,
        CancellationToken cancellationToken)
    {
        return await (
            from partner in dbContext.Partners
            join user in dbContext.Users on partner.UserId equals user.Id
            join person in dbContext.People on user.PersonId equals person.Id
            where partner.Id == partnerId
            select person
        ).FirstOrDefaultAsync(cancellationToken);
    }

    public Task<bool> ExistsByUserIdAsync(Guid userId, CancellationToken cancellationToken)
    {
        return dbContext.Partners
            .AsNoTracking()
            .AnyAsync(p => p.UserId == userId, cancellationToken);
    }

    public Task<PartnerConflictInfo?> FindPersonConflictAsync(
        TaxId taxId,
        Email email,
        Guid? excludePersonId,
        CancellationToken cancellationToken)
    {
        return dbContext.People
            .AsNoTracking()
            .Where(p => excludePersonId == null || p.Id != excludePersonId.Value)
            .Where(p => p.TaxId == taxId || p.Email == email)
            .Select(p => new PartnerConflictInfo(p.TaxId, p.Email))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task GrantPartnerRoleAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return;
        }

        if (!await roleManager.RoleExistsAsync(AppRoles.Partner))
        {
            await roleManager.CreateAsync(new IdentityRole<Guid>(AppRoles.Partner));
        }

        if (!await userManager.IsInRoleAsync(user, AppRoles.Partner))
        {
            await userManager.AddToRoleAsync(user, AppRoles.Partner);
        }

        if (await userManager.IsInRoleAsync(user, AppRoles.NewUser))
        {
            await userManager.RemoveFromRoleAsync(user, AppRoles.NewUser);
        }
    }

    public async Task RevokePartnerRoleAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return;
        }

        if (await userManager.IsInRoleAsync(user, AppRoles.Partner))
        {
            await userManager.RemoveFromRoleAsync(user, AppRoles.Partner);
        }

        if (!await userManager.IsInRoleAsync(user, AppRoles.Admin))
        {
            if (!await roleManager.RoleExistsAsync(AppRoles.NewUser))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(AppRoles.NewUser));
            }

            if (!await userManager.IsInRoleAsync(user, AppRoles.NewUser))
            {
                await userManager.AddToRoleAsync(user, AppRoles.NewUser);
            }
        }
    }

    public void Add(Partner partner)
    {
        dbContext.Partners.Add(partner);
    }

    public async Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            throw new PartnerConflictException("A person or partner with the same taxId, email, or user already exists.");
        }
    }
}
