using System.Net;
using System.Net.Http.Headers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using NSubstitute;
using Partnership.Application.Auth;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Partners;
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
    public async Task GetPartners_WithValidOperatorJwt_ShouldReturn200Ok()
    {
        var readRepo = Substitute.For<IPartnerReadRepository>();
        readRepo
            .GetPagedAsync(Arg.Any<Partnership.Application.Partners.Queries.GetPartners.GetPartnersFilter>(), Arg.Any<CancellationToken>())
            .Returns(PagedResult<PartnerDto>.Create([], page: 1, pageSize: 20, totalCount: 0));

        using var factory = CreateFactory(readRepository: readRepo);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", IssueToken(AppRoles.Operator));

        var response = await client.GetAsync("/api/v1/partners");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task DeletePartner_WithOperatorJwt_ShouldReturn403Forbidden()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", IssueToken(AppRoles.Operator));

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
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", IssueToken(AppRoles.Admin));

        var response = await client.DeleteAsync($"/api/v1/partners/{partner.Id}");

        response.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    }

    private static string IssueToken(params string[] roles)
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

        return generator.GenerateToken(Guid.NewGuid(), "tester@partnership.local", roles).AccessToken;
    }

    private static WebApplicationFactory<Program> CreateFactory(
        IPartnerReadRepository? readRepository = null,
        IPartnerRepository? writeRepository = null)
    {
        return new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting(
                    "ConnectionStrings:Default",
                    "Host=localhost;Port=5432;Database=partnership_test;Username=postgres;Password=postgres");
                builder.UseSetting("Jwt:SigningKey", TestSigningKey);
                builder.UseSetting("Database:ApplyMigrationsOnStartup", "false");

                builder.ConfigureServices(services =>
                {
                    if (readRepository is not null)
                    {
                        services.RemoveAll<IPartnerReadRepository>();
                        services.AddScoped(_ => readRepository);
                    }

                    if (writeRepository is not null)
                    {
                        services.RemoveAll<IPartnerRepository>();
                        services.AddScoped(_ => writeRepository);
                    }
                });
            });
    }
}
