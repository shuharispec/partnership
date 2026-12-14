using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Http.HttpResults;
using Partnership.Api.Common;
using Partnership.Application.Auth;
using Partnership.Application.Common.Validation;

namespace Partnership.Api.Endpoints;

public sealed record CurrentUserResponse(
    Guid Id,
    string Email,
    IReadOnlyList<string> Roles,
    Guid? PersonId = null,
    Guid? PartnerId = null);

public static class AuthEndpoints
{
    public const string AuthRateLimitPolicy = "auth-public";

    public static RouteGroupBuilder MapAuthEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/auth")
            .WithTags("Auth");

        group.MapPost("/register", RegisterAsync)
            .AllowAnonymous()
            .RequireRateLimiting(AuthRateLimitPolicy)
            .WithName("RegisterUser")
            .WithSummary("Register a new user account and issue a JWT")
            .Produces<AuthResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        group.MapPost("/login", LoginAsync)
            .AllowAnonymous()
            .RequireRateLimiting(AuthRateLimitPolicy)
            .WithName("LoginUser")
            .WithSummary("Authenticate with email and password to receive a JWT")
            .Produces<AuthResponse>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        group.MapGet("/me", GetCurrentUser)
            .RequireAuthorization(AuthPolicies.Authenticated)
            .WithName("GetCurrentUser")
            .WithSummary("Return the currently authenticated user's profile and roles")
            .Produces<CurrentUserResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        return group;
    }

    internal static async Task<Results<Created<AuthResponse>, ValidationProblem, ProblemHttpResult>> RegisterAsync(
        RegisterRequest request,
        IValidator<RegisterRequest> validator,
        IAuthService authService,
        CancellationToken cancellationToken)
    {
        var validationResult = await validator.ValidateAsync(request, cancellationToken);
        if (!validationResult.IsValid)
        {
            return validationResult.ToValidationProblem();
        }

        var result = await authService.RegisterAsync(request, cancellationToken);
        if (result.IsConflict)
        {
            return ApiProblemHelpers.ProblemWithCode(
                StatusCodes.Status409Conflict,
                "Conflict",
                result.ConflictDetail ?? "A user with this email address or taxId already exists.",
                "auth.duplicate_email_or_tax_id");
        }

        if (result.ValidationErrors is not null)
        {
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]>(result.ValidationErrors, StringComparer.Ordinal));
        }

        return TypedResults.Created($"/api/v1/auth/me", result.Response!);
    }

    internal static async Task<Results<Ok<AuthResponse>, ValidationProblem, ProblemHttpResult>> LoginAsync(
        LoginRequest request,
        IValidator<LoginRequest> validator,
        IAuthService authService,
        CancellationToken cancellationToken)
    {
        var validationResult = await validator.ValidateAsync(request, cancellationToken);
        if (!validationResult.IsValid)
        {
            return validationResult.ToValidationProblem();
        }

        var response = await authService.LoginAsync(request, cancellationToken);
        if (response is null)
        {
            return ApiProblemHelpers.ProblemWithCode(
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "Invalid email or password.",
                "auth.invalid_credentials");
        }

        return TypedResults.Ok(response);
    }

    internal static Results<Ok<CurrentUserResponse>, ProblemHttpResult> GetCurrentUser(ClaimsPrincipal user)
    {
        var rawId = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        var email = user.FindFirstValue(ClaimTypes.Email) ?? user.FindFirstValue("email") ?? string.Empty;
        var roles = user.FindAll(ClaimTypes.Role).Select(c => c.Value).Distinct().ToArray();

        if (!Guid.TryParse(rawId, out var userId))
        {
            return ApiProblemHelpers.ProblemWithCode(
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "Authenticated user identifier claim is missing.",
                "auth.missing_user_claim");
        }

        var personId = Guid.TryParse(user.FindFirstValue("person_id"), out var parsedPersonId)
            ? parsedPersonId
            : (Guid?)null;
        var partnerId = Guid.TryParse(user.FindFirstValue("partner_id"), out var parsedPartnerId)
            ? parsedPartnerId
            : (Guid?)null;

        return TypedResults.Ok(new CurrentUserResponse(userId, email, roles, personId, partnerId));
    }
}
