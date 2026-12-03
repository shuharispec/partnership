using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using NSubstitute;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class HealthEndpointsTests
{
    [Fact]
    public async Task GetHealthLive_ShouldReturn200OkAndHealthy_WithoutInvokingReadinessChecks()
    {
        // Arrange
        var readinessCheck = Substitute.For<IHealthCheck>();
        readinessCheck
            .CheckHealthAsync(Arg.Any<HealthCheckContext>(), Arg.Any<CancellationToken>())
            .Returns(HealthCheckResult.Unhealthy("Database is down."));

        using var factory = CreateFactory(readinessCheck);
        using var client = factory.CreateClient();

        // Act
        var response = await client.GetAsync("/health/live");
        var body = await response.Content.ReadAsStringAsync();

        // Assert
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        body.ShouldBe("Healthy");
        await readinessCheck
            .DidNotReceiveWithAnyArgs()
            .CheckHealthAsync(default!, default);
    }

    [Fact]
    public async Task GetHealthReady_WhenDatabaseIsHealthy_ShouldReturn200OkAndHealthy()
    {
        // Arrange
        var readinessCheck = Substitute.For<IHealthCheck>();
        readinessCheck
            .CheckHealthAsync(Arg.Any<HealthCheckContext>(), Arg.Any<CancellationToken>())
            .Returns(HealthCheckResult.Healthy("PostgreSQL is reachable."));

        using var factory = CreateFactory(readinessCheck);
        using var client = factory.CreateClient();

        // Act
        var response = await client.GetAsync("/health/ready");
        var body = await response.Content.ReadAsStringAsync();

        // Assert
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        body.ShouldBe("Healthy");
        await readinessCheck
            .Received(1)
            .CheckHealthAsync(Arg.Any<HealthCheckContext>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task GetHealthReady_WhenDatabaseIsUnavailable_ShouldReturn503ServiceUnavailableAndUnhealthy()
    {
        // Arrange
        var readinessCheck = Substitute.For<IHealthCheck>();
        readinessCheck
            .CheckHealthAsync(Arg.Any<HealthCheckContext>(), Arg.Any<CancellationToken>())
            .Returns(HealthCheckResult.Unhealthy("PostgreSQL readiness check failed."));

        using var factory = CreateFactory(readinessCheck);
        using var client = factory.CreateClient();

        // Act
        var response = await client.GetAsync("/health/ready");
        var body = await response.Content.ReadAsStringAsync();

        // Assert
        response.StatusCode.ShouldBe(HttpStatusCode.ServiceUnavailable);
        body.ShouldBe("Unhealthy");
        await readinessCheck
            .Received(1)
            .CheckHealthAsync(Arg.Any<HealthCheckContext>(), Arg.Any<CancellationToken>());
    }

    private static WebApplicationFactory<Program> CreateFactory(IHealthCheck readinessCheckStub)
    {
        return new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting(
                    "ConnectionStrings:Default",
                    "Host=localhost;Port=5432;Database=partnership_test;Username=postgres;Password=postgres");
                builder.UseSetting(
                    "Jwt:SigningKey",
                    "test-only-partnership-jwt-signing-key-32-chars!");

                builder.ConfigureServices(services =>
                {
                    services.PostConfigure<HealthCheckServiceOptions>(options =>
                    {
                        var existing = options.Registrations.FirstOrDefault(r => r.Name == "postgresql");
                        if (existing is not null)
                        {
                            options.Registrations.Remove(existing);
                        }

                        options.Registrations.Add(new HealthCheckRegistration(
                            name: "postgresql",
                            instance: readinessCheckStub,
                            failureStatus: null,
                            tags: ["ready"]));
                    });
                });
            });
    }
}
