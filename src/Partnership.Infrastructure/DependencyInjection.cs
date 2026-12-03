using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Partnership.Application.Partners.Ports;
using Partnership.Infrastructure.Persistence;
using Partnership.Infrastructure.Persistence.Repositories;

namespace Partnership.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        string connectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);

        services.AddSingleton(_ => NpgsqlDataSource.Create(connectionString));
        services.AddDbContext<PartnershipDbContext>((serviceProvider, options) =>
            options.UseNpgsql(serviceProvider.GetRequiredService<NpgsqlDataSource>()));
        services.AddScoped<IDbConnection>(serviceProvider =>
            serviceProvider.GetRequiredService<NpgsqlDataSource>().CreateConnection());

        services.AddScoped<IPartnerRepository, EfPartnerRepository>();
        services.AddScoped<IPartnerReadRepository, DapperPartnerReadRepository>();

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
}
