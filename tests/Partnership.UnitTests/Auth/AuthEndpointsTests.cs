using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using NSubstitute;
using Partnership.Api.Endpoints;
using Partnership.Application.Auth;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Auth;

public sealed class AuthEndpointsTests
{
    [Fact]
    public async Task RegisterAsync_WithValidRequest_ShouldReturn201Created()
    {
        var request = new RegisterRequest("ops@acme.com", "StrongPass123", "Ops User");
        var expected = new AuthResponse("jwt-token", DateTimeOffset.UtcNow.AddHours(1), Guid.NewGuid(), "ops@acme.com", [AppRoles.Operator]);
        var authService = Substitute.For<IAuthService>();
        authService.RegisterAsync(request, Arg.Any<CancellationToken>()).Returns(AuthOperationResult.Success(expected));

        var result = await AuthEndpoints.RegisterAsync(request, new RegisterRequestValidator(), authService, CancellationToken.None);

        var created = result.Result.ShouldBeOfType<Created<AuthResponse>>();
        created.Value.ShouldBe(expected);
    }

    [Fact]
    public async Task RegisterAsync_WithWeakPassword_ShouldReturn400ValidationProblem()
    {
        var request = new RegisterRequest("ops@acme.com", "weak", null);
        var authService = Substitute.For<IAuthService>();

        var result = await AuthEndpoints.RegisterAsync(request, new RegisterRequestValidator(), authService, CancellationToken.None);

        var validation = result.Result.ShouldBeOfType<ValidationProblem>();
        validation.ProblemDetails.Errors.ShouldContainKey("password");
        await authService.DidNotReceiveWithAnyArgs().RegisterAsync(default!, default);
    }

    [Fact]
    public async Task RegisterAsync_WhenDuplicateEmail_ShouldReturn409Problem()
    {
        var request = new RegisterRequest("dup@acme.com", "StrongPass123", null);
        var authService = Substitute.For<IAuthService>();
        authService.RegisterAsync(request, Arg.Any<CancellationToken>()).Returns(AuthOperationResult.Conflict());

        var result = await AuthEndpoints.RegisterAsync(request, new RegisterRequestValidator(), authService, CancellationToken.None);

        var problem = result.Result.ShouldBeOfType<ProblemHttpResult>();
        problem.StatusCode.ShouldBe(StatusCodes.Status409Conflict);
    }

    [Fact]
    public async Task LoginAsync_WhenInvalidCredentials_ShouldReturn401Problem()
    {
        var request = new LoginRequest("ops@acme.com", "WrongPass123");
        var authService = Substitute.For<IAuthService>();
        authService.LoginAsync(request, Arg.Any<CancellationToken>()).Returns((AuthResponse?)null);

        var result = await AuthEndpoints.LoginAsync(request, new LoginRequestValidator(), authService, CancellationToken.None);

        var problem = result.Result.ShouldBeOfType<ProblemHttpResult>();
        problem.StatusCode.ShouldBe(StatusCodes.Status401Unauthorized);
    }

    [Fact]
    public void GetCurrentUser_WithAuthenticatedPrincipal_ShouldReturn200Ok()
    {
        var userId = Guid.NewGuid();
        var identity = new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
            new Claim(ClaimTypes.Email, "admin@partnership.local"),
            new Claim(ClaimTypes.Role, AppRoles.Admin)
        ], "Bearer");

        var result = AuthEndpoints.GetCurrentUser(new ClaimsPrincipal(identity));

        var ok = result.Result.ShouldBeOfType<Ok<CurrentUserResponse>>();
        ok.Value.ShouldNotBeNull();
        ok.Value.Id.ShouldBe(userId);
        ok.Value.Email.ShouldBe("admin@partnership.local");
        ok.Value.Roles.ShouldContain(AppRoles.Admin);
    }
}
