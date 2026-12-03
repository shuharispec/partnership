using System.Data;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using NSubstitute;
using Partnership.Infrastructure.Persistence;
using Partnership.Api.Middleware;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class HealthSmokeTests
{
    [Fact]
    public void ServiceRegistrations_ShouldConfigureDbContextAndDbConnectionAsScoped()
    {
        // Arrange
        var services = new ServiceCollection();
        const string connectionString = "Host=localhost;Port=5432;Database=partnership;Username=postgres;Password=postgres";

        services.AddDbContext<PartnershipDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<IDbConnection>(_ => new NpgsqlConnection(connectionString));

        // Act
        var dbContextDescriptor = services.FirstOrDefault(d => d.ServiceType == typeof(PartnershipDbContext));
        var dbConnectionDescriptor = services.FirstOrDefault(d => d.ServiceType == typeof(IDbConnection));

        // Assert
        dbContextDescriptor.ShouldNotBeNull();
        dbContextDescriptor.Lifetime.ShouldBe(ServiceLifetime.Scoped);

        dbConnectionDescriptor.ShouldNotBeNull();
        dbConnectionDescriptor.Lifetime.ShouldBe(ServiceLifetime.Scoped);
    }

    [Fact]
    public async Task GlobalExceptionHandler_InProduction_ShouldReturnSanitizedProblemDetails()
    {
        // Arrange
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);

        var handler = new GlobalExceptionHandler(logger, environment);
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Method = HttpMethods.Get;
        httpContext.Request.Path = "/api/v1/partners";
        httpContext.TraceIdentifier = "trace-123";
        httpContext.Response.Body = new MemoryStream();

        // Act
        var handled = await handler.TryHandleAsync(
            httpContext,
            new InvalidOperationException("Sensitive SQL detail"),
            CancellationToken.None);

        // Assert
        handled.ShouldBeTrue();
        httpContext.Response.StatusCode.ShouldBe(StatusCodes.Status500InternalServerError);
        httpContext.Response.ContentType.ShouldNotBeNull().ShouldContain("application/problem+json");

        httpContext.Response.Body.Position = 0;
        var problem = await JsonSerializer.DeserializeAsync<ProblemDetails>(httpContext.Response.Body);
        problem.ShouldNotBeNull();
        problem.Status.ShouldBe(StatusCodes.Status500InternalServerError);
        problem.Detail.ShouldNotBeNull().ShouldNotContain("Sensitive SQL detail");
        problem.Extensions.ShouldContainKey("traceId");
    }

    [Fact]
    public async Task GlobalExceptionHandler_InDevelopment_ShouldIncludeExceptionMessage()
    {
        // Arrange
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Development);

        var handler = new GlobalExceptionHandler(logger, environment);
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Method = HttpMethods.Get;
        httpContext.Request.Path = "/api/v1/partners";
        httpContext.Response.Body = new MemoryStream();

        // Act
        var handled = await handler.TryHandleAsync(
            httpContext,
            new InvalidOperationException("Detailed dev error"),
            CancellationToken.None);

        // Assert
        handled.ShouldBeTrue();
        httpContext.Response.Body.Position = 0;
        var problem = await JsonSerializer.DeserializeAsync<ProblemDetails>(httpContext.Response.Body);
        problem.ShouldNotBeNull();
        problem.Detail.ShouldBe("Detailed dev error");
    }
}
