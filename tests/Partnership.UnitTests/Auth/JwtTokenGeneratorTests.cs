using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Partnership.Application.Auth;
using Partnership.Infrastructure.Auth;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Auth;

public sealed class JwtTokenGeneratorTests
{
    private const string TestSigningKey = "unit-test-partnership-jwt-signing-key-min-32-chars!";

    [Fact]
    public void GenerateToken_ShouldIssueValidSignedHs256JwtWithExpectedClaims()
    {
        var options = Options.Create(new JwtOptions
        {
            Issuer = "Partnership.Api",
            Audience = "Partnership.Client",
            SigningKey = TestSigningKey,
            ExpirationMinutes = 45
        });

        var generator = new JwtTokenGenerator(options, TimeProvider.System);
        var userId = Guid.NewGuid();
        var personId = Guid.NewGuid();
        var partnerId = Guid.NewGuid();
        var roles = new[] { AppRoles.Admin, AppRoles.Partner };

        var token = generator.GenerateToken(userId, "admin@partnership.local", roles, personId, partnerId);

        token.AccessToken.ShouldNotBeNullOrWhiteSpace();
        token.ExpiresAt.ShouldBeGreaterThan(DateTimeOffset.UtcNow.AddMinutes(40));

        var handler = new JwtSecurityTokenHandler();
        var principal = handler.ValidateToken(
            token.AccessToken,
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = "Partnership.Api",
                ValidateAudience = true,
                ValidAudience = "Partnership.Client",
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSigningKey)),
                ValidateLifetime = true
            },
            out var validatedToken);

        validatedToken.ShouldBeOfType<JwtSecurityToken>().Header.Alg.ShouldBe(SecurityAlgorithms.HmacSha256);
        principal.FindFirstValue(ClaimTypes.NameIdentifier).ShouldBe(userId.ToString());
        principal.FindFirstValue(ClaimTypes.Email).ShouldBe("admin@partnership.local");
        principal.FindFirstValue("person_id").ShouldBe(personId.ToString());
        principal.FindFirstValue("partner_id").ShouldBe(partnerId.ToString());
        principal.IsInRole(AppRoles.Admin).ShouldBeTrue();
        principal.IsInRole(AppRoles.Partner).ShouldBeTrue();
    }

    [Fact]
    public void JwtOptions_Validate_ShouldThrow_WhenSigningKeyTooShort()
    {
        var options = new JwtOptions { SigningKey = "too-short" };

        Should.Throw<InvalidOperationException>(() => options.Validate());
    }
}
