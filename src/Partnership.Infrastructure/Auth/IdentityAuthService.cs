using Microsoft.AspNetCore.Identity;
using Partnership.Application.Auth;
using Partnership.Domain.ValueObjects;

namespace Partnership.Infrastructure.Auth;

public sealed class IdentityAuthService(
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager,
    IJwtTokenGenerator jwtTokenGenerator) : IAuthService
{
    public async Task<AuthOperationResult> RegisterAsync(
        RegisterRequest request,
        CancellationToken cancellationToken)
    {
        var normalizedEmail = Email.Normalize(request.Email);
        var existingUser = await userManager.FindByEmailAsync(normalizedEmail);
        if (existingUser is not null)
        {
            return AuthOperationResult.Conflict();
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = normalizedEmail,
            Email = normalizedEmail,
            EmailConfirmed = true,
            FullName = string.IsNullOrWhiteSpace(request.FullName) ? null : request.FullName.Trim()
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            if (createResult.Errors.Any(e =>
                    e.Code is nameof(IdentityErrorDescriber.DuplicateEmail) or nameof(IdentityErrorDescriber.DuplicateUserName)))
            {
                return AuthOperationResult.Conflict();
            }

            var errors = new Dictionary<string, string[]>(StringComparer.Ordinal)
            {
                ["password"] = createResult.Errors.Select(e => e.Description).ToArray()
            };
            return AuthOperationResult.FailedValidation(errors);
        }

        await EnsureRoleExistsAsync(AppRoles.Operator);
        await userManager.AddToRoleAsync(user, AppRoles.Operator);

        var roles = new[] { AppRoles.Operator };
        var token = jwtTokenGenerator.GenerateToken(user.Id, normalizedEmail, roles);

        return AuthOperationResult.Success(new AuthResponse(
            token.AccessToken,
            token.ExpiresAt,
            user.Id,
            normalizedEmail,
            roles));
    }

    public async Task<AuthResponse?> LoginAsync(
        LoginRequest request,
        CancellationToken cancellationToken)
    {
        var normalizedEmail = Email.Normalize(request.Email);
        var user = await userManager.FindByEmailAsync(normalizedEmail);
        if (user is null)
        {
            return null;
        }

        var passwordValid = await userManager.CheckPasswordAsync(user, request.Password);
        if (!passwordValid)
        {
            return null;
        }

        var roles = (await userManager.GetRolesAsync(user)).ToArray();
        var token = jwtTokenGenerator.GenerateToken(user.Id, user.Email ?? normalizedEmail, roles);

        return new AuthResponse(
            token.AccessToken,
            token.ExpiresAt,
            user.Id,
            user.Email ?? normalizedEmail,
            roles);
    }

    private async Task EnsureRoleExistsAsync(string roleName)
    {
        if (!await roleManager.RoleExistsAsync(roleName))
        {
            await roleManager.CreateAsync(new IdentityRole<Guid>(roleName));
        }
    }
}
