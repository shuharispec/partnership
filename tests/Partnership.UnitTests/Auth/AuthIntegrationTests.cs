using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using NSubstitute;
using Partnership.Application.Auth;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Partners.Ports;
using Partnership.Infrastructure.Auth;
using Partnership.UnitTests.Builders;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Auth;

public sealed class AuthIntegrationTests
{
    private const string TestSigningKey = "integration-test-partnership-jwt-signing-key-32-chars!";

    [Fact]
    public async Task GetPartners_WithoutToken_ShouldReturn401Unauthorized()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/partners");

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetPartners_WithPartnerJwt_ShouldReturn403Forbidden()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            IssueToken(Guid.NewGuid(), AppRoles.Partner));

        var response = await client.GetAsync("/api/v1/partners");

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task GetCampaigns_WithPartnerJwt_ShouldReturn200Ok()
    {
        var campaignReadRepo = Substitute.For<ICampaignReadRepository>();
        campaignReadRepo
            .GetSummaryAsync(Arg.Any<string?>(), Arg.Any<Partnership.Domain.Campaigns.CampaignStatus?>(), Arg.Any<CancellationToken>())
            .Returns(new CampaignsSummaryDto([], 100_000));

        using var factory = CreateFactory(campaignReadRepository: campaignReadRepo);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            IssueToken(Guid.NewGuid(), AppRoles.Partner));

        var response = await client.GetAsync("/api/v1/campaigns");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task GetCampaigns_WithUnpromotedUserJwt_ShouldReturn403Forbidden()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            IssueToken(null, AppRoles.NewUser));

        var response = await client.GetAsync("/api/v1/campaigns");

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task DeletePartner_WithPartnerJwt_ShouldReturn403Forbidden()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            IssueToken(Guid.NewGuid(), AppRoles.Partner));

        var response = await client.DeleteAsync($"/api/v1/partners/{Guid.NewGuid()}");

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task DeletePartner_WithAdminJwt_ShouldReturn204NoContent()
    {
        var partner = PartnerBuilder.Default().Build();
        var writeRepo = Substitute.For<IPartnerRepository>();
        writeRepo.GetByIdAsync(partner.Id, Arg.Any<CancellationToken>()).Returns(partner);

        using var factory = CreateFactory(writeRepository: writeRepo);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            IssueToken(null, AppRoles.Admin));

        var response = await client.DeleteAsync($"/api/v1/partners/{partner.Id}");

        response.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task SubmitAdhesion_WithAdminJwtWithoutPartnerId_ShouldReturn403Forbidden()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer",
            IssueToken(null, AppRoles.Admin));

        var response = await client.PostAsJsonAsync(
            $"/api/v1/campaigns/{Guid.NewGuid()}/adhesions",
            new { requestedQuotas = 100 });

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    private static string IssueToken(Guid? partnerId, params string[] roles)
    {
        var generator = new JwtTokenGenerator(
            Options.Create(new JwtOptions
            {
                Issuer = "Partnership.Api",
                Audience = "Partnership.Client",
                SigningKey = TestSigningKey,
                ExpirationMinutes = 30
            }),
            TimeProvider.System);

        return generator.GenerateToken(
            Guid.NewGuid(),
            "tester@partnership.local",
            roles,
            Guid.NewGuid(),
            partnerId).AccessToken;
    }

    private static WebApplicationFactory<Program> CreateFactory(
        IPartnerReadRepository? readRepository = null,
        IPartnerRepository? writeRepository = null,
        ICampaignReadRepository? campaignReadRepository = null)
    {
        return new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Production");
                builder.UseSetting("ConnectionStrings:Default", "Host=localhost;Database=partnership_test;Username=postgres;Password=postgres");
                builder.UseSetting("Jwt:Issuer", "Partnership.Api");
                builder.UseSetting("Jwt:Audience", "Partnership.Client");
                builder.UseSetting("Jwt:SigningKey", TestSigningKey);
                builder.UseSetting("Database:ApplyMigrationsOnStartup", "false");
                builder.ConfigureServices(services =>
                {
                    services.RemoveAll<IPartnerReadRepository>();
                    services.RemoveAll<IPartnerRepository>();
                    services.RemoveAll<ICampaignReadRepository>();
                    services.AddScoped(_ => readRepository ?? Substitute.For<IPartnerReadRepository>());
                    services.AddScoped(_ => writeRepository ?? Substitute.For<IPartnerRepository>());
                    services.AddScoped(_ => campaignReadRepository ?? Substitute.For<ICampaignReadRepository>());
                });
            });
    }
}
