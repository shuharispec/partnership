using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using Partnership.Application.Auth;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class SecurityHardeningTests
{
    [Fact]
    public async Task AuthLogin_WhenExceedingRateLimit_ShouldReturn429ProblemDetails()
    {
        // Arrange
        var authService = Substitute.For<IAuthService>();
        authService
            .LoginAsync(Arg.Any<LoginRequest>(), Arg.Any<CancellationToken>())
            .Returns((AuthResponse?)null);

        using var factory = CreateFactory(authService, authPermitLimit: 2);
        using var client = factory.CreateClient();
        var payload = new LoginRequest("partner@example.com", "WrongPassword123!");

        // Act
        var first = await client.PostAsJsonAsync("/api/v1/auth/login", payload);
        var second = await client.PostAsJsonAsync("/api/v1/auth/login", payload);
        var third = await client.PostAsJsonAsync("/api/v1/auth/login", payload);
        var body = await third.Content.ReadAsStringAsync();

        // Assert
        first.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        second.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        third.StatusCode.ShouldBe(HttpStatusCode.TooManyRequests);
        third.Content.Headers.ContentType?.MediaType.ShouldBe("application/problem+json");
        body.ShouldContain("Too Many Requests");
    }

    [Fact]
    public async Task AuthLogin_ShouldPartitionRateLimitByForwardedClientIp()
    {
        // Arrange
        var authService = Substitute.For<IAuthService>();
        authService
            .LoginAsync(Arg.Any<LoginRequest>(), Arg.Any<CancellationToken>())
            .Returns((AuthResponse?)null);

        using var factory = CreateFactory(authService, authPermitLimit: 1);
        using var client = factory.CreateClient();
        var payload = new LoginRequest("partner@example.com", "WrongPassword123!");

        // Act: Client A consumes its 1 permit
        using var reqA1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(payload)
        };
        reqA1.Headers.Add("X-Forwarded-For", "198.51.100.10");
        reqA1.Headers.Add("X-Forwarded-Proto", "https");
        var respA1 = await client.SendAsync(reqA1);

        // Client A second request is rate limited
        using var reqA2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(payload)
        };
        reqA2.Headers.Add("X-Forwarded-For", "198.51.100.10");
        var respA2 = await client.SendAsync(reqA2);

        // Client B has a separate IP partition and still succeeds (returns 401, not 429)
        using var reqB1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(payload)
        };
        reqB1.Headers.Add("X-Forwarded-For", "203.0.113.25");
        var respB1 = await client.SendAsync(reqB1);

        // Assert
        respA1.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        respA2.StatusCode.ShouldBe(HttpStatusCode.TooManyRequests);
        respB1.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Cors_WithEmptyPublicUrlSlot_ShouldAllowConfiguredPublicOrigin()
    {
        // Arrange
        var authService = Substitute.For<IAuthService>();
        using var factory = CreateFactory(
            authService,
            authPermitLimit: 10,
            corsOrigins: ["http://localhost:4200", "", "https://demo-env.trycloudflare.com"]);
        using var client = factory.CreateClient();

        using var request = new HttpRequestMessage(HttpMethod.Get, "/health/live");
        request.Headers.Add("Origin", "https://demo-env.trycloudflare.com");

        // Act
        var response = await client.SendAsync(request);

        // Assert
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values).ShouldBeTrue();
        values.ShouldContain("https://demo-env.trycloudflare.com");
    }

    private static WebApplicationFactory<Program> CreateFactory(
        IAuthService authServiceStub,
        int authPermitLimit,
        string[]? corsOrigins = null)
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
                builder.UseSetting("RateLimiting:Enabled", "true");
                builder.UseSetting("RateLimiting:AuthPermitLimit", authPermitLimit.ToString());
                builder.UseSetting("RateLimiting:AuthWindowSeconds", "60");

                if (corsOrigins is not null)
                {
                    for (var i = 0; i < corsOrigins.Length; i++)
                    {
                        builder.UseSetting($"Cors:AllowedOrigins:{i}", corsOrigins[i]);
                    }
                }

                builder.ConfigureServices(services =>
                {
                    var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(IAuthService));
                    if (descriptor is not null)
                    {
                        services.Remove(descriptor);
                    }

                    services.AddScoped(_ => authServiceStub);
                });
            });
    }
}
