using System.Data;
using System.Data.Common;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;
using NSubstitute;
using Partnership.Infrastructure.Health;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class PostgresReadinessHealthCheckTests
{
    [Fact]
    public async Task CheckHealthAsync_WhenSelect1Succeeds_ShouldReturnHealthy()
    {
        // Arrange
        string? executedSql = null;
        await using var dataSource = new FakeDbDataSource((sql, _) =>
        {
            executedSql = sql;
            return Task.FromResult<object?>(1);
        });
        var logger = Substitute.For<ILogger<PostgresReadinessHealthCheck>>();
        var healthCheck = new PostgresReadinessHealthCheck(dataSource, logger, TimeSpan.FromSeconds(2));

        // Act
        var result = await healthCheck.CheckHealthAsync(new HealthCheckContext(), CancellationToken.None);

        // Assert
        result.Status.ShouldBe(HealthStatus.Healthy);
        executedSql.ShouldBe("SELECT 1");
    }

    [Fact]
    public async Task CheckHealthAsync_WhenDatabaseFails_ShouldReturnUnhealthyWithoutExposingConnectionString()
    {
        // Arrange
        const string sensitiveSecret = "Password=super-secret-password;Host=db.internal";
        await using var dataSource = new FakeDbDataSource((_, _) =>
            Task.FromException<object?>(new FakeDbException($"Connection failed: {sensitiveSecret}")));
        var logger = Substitute.For<ILogger<PostgresReadinessHealthCheck>>();
        var healthCheck = new PostgresReadinessHealthCheck(dataSource, logger, TimeSpan.FromSeconds(2));

        // Act
        var result = await healthCheck.CheckHealthAsync(new HealthCheckContext(), CancellationToken.None);

        // Assert
        result.Status.ShouldBe(HealthStatus.Unhealthy);
        result.Exception.ShouldBeNull();
        result.Description.ShouldNotBeNull();
        result.Description.ShouldNotContain("super-secret-password");
        result.Description.ShouldNotContain("db.internal");
    }

    [Fact]
    public async Task CheckHealthAsync_WhenQueryExceedsTimeout_ShouldReturnUnhealthy()
    {
        // Arrange
        await using var dataSource = new FakeDbDataSource(async (_, cancellationToken) =>
        {
            await Task.Delay(TimeSpan.FromSeconds(5), cancellationToken);
            return 1;
        });
        var logger = Substitute.For<ILogger<PostgresReadinessHealthCheck>>();
        var healthCheck = new PostgresReadinessHealthCheck(dataSource, logger, TimeSpan.FromMilliseconds(50));

        // Act
        var result = await healthCheck.CheckHealthAsync(new HealthCheckContext(), CancellationToken.None);

        // Assert
        result.Status.ShouldBe(HealthStatus.Unhealthy);
        result.Exception.ShouldBeNull();
    }

    private sealed class FakeDbException(string message) : DbException(message);

    private sealed class FakeDbDataSource(Func<string, CancellationToken, Task<object?>> executeScalar) : DbDataSource
    {
        public override string ConnectionString => "Host=fake;Database=fake;Username=fake;Password=fake";

        protected override DbConnection CreateDbConnection() => throw new NotSupportedException();

        protected override DbCommand CreateDbCommand(string? commandText = null) =>
            new FakeDbCommand(commandText ?? string.Empty, executeScalar);
    }

    private sealed class FakeDbCommand(
        string commandText,
        Func<string, CancellationToken, Task<object?>> executeScalar) : DbCommand
    {
        [System.Diagnostics.CodeAnalysis.AllowNull]
        public override string CommandText { get; set; } = commandText;
        public override int CommandTimeout { get; set; }
        public override CommandType CommandType { get; set; }
        public override bool DesignTimeVisible { get; set; }
        public override UpdateRowSource UpdatedRowSource { get; set; }
        protected override DbConnection? DbConnection { get; set; }
        protected override DbParameterCollection DbParameterCollection => throw new NotSupportedException();
        protected override DbTransaction? DbTransaction { get; set; }

        public override void Cancel() { }
        public override int ExecuteNonQuery() => throw new NotSupportedException();
        public override object? ExecuteScalar() => throw new NotSupportedException();
        public override Task<object?> ExecuteScalarAsync(CancellationToken cancellationToken) =>
            executeScalar(CommandText, cancellationToken);
        public override void Prepare() { }
        protected override DbParameter CreateDbParameter() => throw new NotSupportedException();
        protected override DbDataReader ExecuteDbDataReader(CommandBehavior behavior) => throw new NotSupportedException();
    }
}
