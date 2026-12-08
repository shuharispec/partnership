using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Partnership.Application.Auth;
using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;
using Partnership.Infrastructure.Persistence;

namespace Partnership.Infrastructure.Auth;

public static class IdentitySeeder
{
    public const string DemoAdminEmail = "admin@partnership.local";
    public const string DemoPartnerEmail = "partner@partnership.local";

    public static async Task SeedAsync(
        RoleManager<IdentityRole<Guid>> roleManager,
        UserManager<ApplicationUser> userManager,
        PartnershipDbContext dbContext,
        ILogger logger,
        bool seedDemoUsers,
        string? demoAdminPassword,
        string? demoPartnerPassword,
        CancellationToken cancellationToken = default)
    {
        foreach (var role in AppRoles.All)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
            }
        }

        if (!seedDemoUsers)
        {
            return;
        }

        if (!string.IsNullOrWhiteSpace(demoAdminPassword))
        {
            await EnsureUserAsync(
                userManager,
                dbContext,
                logger,
                DemoAdminEmail,
                "Demo Administrator",
                "90000000001",
                demoAdminPassword,
                AppRoles.Admin,
                createPartnerRecord: false,
                cancellationToken);
        }

        if (!string.IsNullOrWhiteSpace(demoPartnerPassword))
        {
            await EnsureUserAsync(
                userManager,
                dbContext,
                logger,
                DemoPartnerEmail,
                "Demo Partner",
                "90000000002",
                demoPartnerPassword,
                AppRoles.Partner,
                createPartnerRecord: true,
                cancellationToken);
        }
    }

    private static async Task EnsureUserAsync(
        UserManager<ApplicationUser> userManager,
        PartnershipDbContext dbContext,
        ILogger logger,
        string email,
        string fullName,
        string taxIdRaw,
        string password,
        string role,
        bool createPartnerRecord,
        CancellationToken cancellationToken)
    {
        var existingUser = await userManager.FindByEmailAsync(email);
        if (existingUser is not null)
        {
            if (!await userManager.IsInRoleAsync(existingUser, role))
            {
                await userManager.AddToRoleAsync(existingUser, role);
            }

            if (createPartnerRecord &&
                !await dbContext.Partners.AnyAsync(p => p.UserId == existingUser.Id && p.DeletedAt == null, cancellationToken))
            {
                dbContext.Partners.Add(Partner.Create(existingUser.Id, PartnerTier.Gold, DateTimeOffset.UtcNow, PartnerStatus.Active));
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            return;
        }

        var now = DateTimeOffset.UtcNow;
        var normalizedEmail = Email.Create(email);
        var taxId = TaxId.Create(taxIdRaw);

        var person = await dbContext.People
            .FirstOrDefaultAsync(p => p.Email == normalizedEmail || p.TaxId == taxId, cancellationToken);

        if (person is null)
        {
            person = Person.Create(fullName, taxId, normalizedEmail, now);
            dbContext.People.Add(person);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            PersonId = person.Id
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            logger.LogWarning("Failed to seed demo user {Email}: {Errors}",
                email,
                string.Join("; ", result.Errors.Select(e => e.Description)));
            return;
        }

        await userManager.AddToRoleAsync(user, role);

        if (createPartnerRecord)
        {
            dbContext.Partners.Add(Partner.Create(user.Id, PartnerTier.Gold, now, PartnerStatus.Active));
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        logger.LogInformation("Seeded demo user {Email} with role {Role}.", email, role);
    }
}
