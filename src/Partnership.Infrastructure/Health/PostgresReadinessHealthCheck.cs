using System.Data.Common;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Partnership.Infrastructure.Health;

public sealed class PostgresReadinessHealthCheck : IHealthCheck
{
    public static readonly TimeSpan DefaultTimeout = TimeSpan.FromSeconds(3);

    private readonly DbDataSource _dataSource;
    private readonly ILogger<PostgresReadinessHealthCheck> _logger;
    private readonly TimeSpan _timeout;

    [ActivatorUtilitiesConstructor]
    public PostgresReadinessHealthCheck(
        NpgsqlDataSource dataSource,
        ILogger<PostgresReadinessHealthCheck> logger)
        : this((DbDataSource)dataSource, logger, DefaultTimeout)
    {
    }

    internal PostgresReadinessHealthCheck(
        DbDataSource dataSource,
        ILogger<PostgresReadinessHealthCheck> logger,
        TimeSpan timeout)
    {
        _dataSource = dataSource;
        _logger = logger;
        _timeout = timeout;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(_timeout);

        try
        {
            await using var command = _dataSource.CreateCommand("SELECT 1");
            command.CommandTimeout = Math.Max(1, (int)Math.Ceiling(_timeout.TotalSeconds));

            await command.ExecuteScalarAsync(timeoutCts.Token);
            return HealthCheckResult.Healthy("PostgreSQL is reachable.");
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex) when (ex is DbException or TimeoutException or OperationCanceledException or InvalidOperationException)
        {
            _logger.LogWarning("PostgreSQL readiness check failed with {ExceptionType}.", ex.GetType().Name);
            return HealthCheckResult.Unhealthy("PostgreSQL readiness check failed.");
        }
    }
}
