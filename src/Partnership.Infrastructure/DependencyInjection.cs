using System.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;
using Partnership.Application.Auth;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Partners.Ports;
using Partnership.Application.People.Ports;
using Partnership.Application.Treasury.Ports;
using Partnership.Infrastructure.Auth;
using Partnership.Infrastructure.Persistence;
using Partnership.Infrastructure.Persistence.Repositories;

namespace Partnership.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        string connectionString,
        JwtOptions jwtOptions)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);
        ArgumentNullException.ThrowIfNull(jwtOptions);
        jwtOptions.Validate();

        services.Configure<JwtOptions>(options =>
        {
            options.Issuer = jwtOptions.Issuer;
            options.Audience = jwtOptions.Audience;
            options.SigningKey = jwtOptions.SigningKey;
            options.ExpirationMinutes = jwtOptions.ExpirationMinutes;
        });

        services.AddSingleton(_ => NpgsqlDataSource.Create(connectionString));
        services.AddDbContext<PartnershipDbContext>((serviceProvider, options) =>
            options.UseNpgsql(serviceProvider.GetRequiredService<NpgsqlDataSource>()));
        services.AddScoped<IDbConnection>(serviceProvider =>
            serviceProvider.GetRequiredService<NpgsqlDataSource>().CreateConnection());

        services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.User.RequireUniqueEmail = true;
                options.Password.RequiredLength = RegisterRequestValidator.MinPasswordLength;
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = false;
            })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<PartnershipDbContext>();

        services.AddScoped<IPersonDirectory, EfPersonDirectory>();
        services.AddScoped<IPartnerRepository, EfPartnerRepository>();
        services.AddScoped<IPartnerReadRepository, DapperPartnerReadRepository>();
        services.AddScoped<ICapTableReadRepository, EfCapTableReadRepository>();
        services.AddScoped<ICapTableLedgerRepository, EfCapTableLedgerRepository>();
        services.AddScoped<ITreasuryRepository, EfTreasuryRepository>();
        services.AddScoped<ICampaignRepository, EfCampaignRepository>();
        services.AddScoped<ICampaignReadRepository, EfCampaignRepository>();
        services.AddScoped<IAdhesionRepository, EfAdhesionRepository>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddScoped<IAuthService, IdentityAuthService>();

        return services;
    }

    public static async Task ApplyMigrationsAsync(
        this IServiceProvider services,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<PartnershipDbContext>();
        await dbContext.Database.MigrateAsync(cancellationToken);
    }

    public static async Task SeedIdentityAsync(
        this IServiceProvider services,
        bool seedDemoUsers,
        string? demoAdminPassword,
        string? demoPartnerPassword)
    {
        await using var scope = services.CreateAsyncScope();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var dbContext = scope.ServiceProvider.GetRequiredService<PartnershipDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("IdentitySeeder");

        await IdentitySeeder.SeedAsync(
            roleManager,
            userManager,
            dbContext,
            logger,
            seedDemoUsers,
            demoAdminPassword,
            demoPartnerPassword);
    }

    public static async Task SeedCapTableAsync(
        this IServiceProvider services,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<PartnershipDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("CapTableSeeder");

        await CapTableSeeder.SeedAsync(dbContext, userManager, roleManager, logger, cancellationToken);
        await CampaignSeeder.SeedAsync(dbContext, logger, cancellationToken);
    }
}
