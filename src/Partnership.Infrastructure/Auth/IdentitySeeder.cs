using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Partnership.Application.Auth;

namespace Partnership.Infrastructure.Auth;

public static class IdentitySeeder
{
    public const string DemoAdminEmail = "admin@partnership.local";
    public const string DemoOperatorEmail = "operator@partnership.local";

    public static async Task SeedAsync(
        RoleManager<IdentityRole<Guid>> roleManager,
        UserManager<ApplicationUser> userManager,
        ILogger logger,
        bool seedDemoUsers,
        string? demoAdminPassword,
        string? demoOperatorPassword)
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
            await EnsureUserAsync(userManager, logger, DemoAdminEmail, "Demo Administrator", demoAdminPassword, AppRoles.Admin);
        }

        if (!string.IsNullOrWhiteSpace(demoOperatorPassword))
        {
            await EnsureUserAsync(userManager, logger, DemoOperatorEmail, "Demo Operator", demoOperatorPassword, AppRoles.Operator);
        }
    }

    private static async Task EnsureUserAsync(
        UserManager<ApplicationUser> userManager,
        ILogger logger,
        string email,
        string fullName,
        string password,
        string role)
    {
        var existing = await userManager.FindByEmailAsync(email);
        if (existing is not null)
        {
            return;
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName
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
        logger.LogInformation("Seeded demo user {Email} with role {Role}.", email, role);
    }
}
