using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Partnership.Application.Auth;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;
using Partnership.Infrastructure.Persistence;

namespace Partnership.Infrastructure.Auth;

public sealed class IdentityAuthService(
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager,
    PartnershipDbContext dbContext,
    IJwtTokenGenerator jwtTokenGenerator,
    TimeProvider timeProvider) : IAuthService
{
    public async Task<AuthOperationResult> RegisterAsync(
        RegisterRequest request,
        CancellationToken cancellationToken)
    {
        var email = Email.Create(request.Email);
        var taxId = TaxId.Create(request.TaxId);

        var existingUser = await userManager.FindByEmailAsync(email.Value);
        if (existingUser is not null)
        {
            return AuthOperationResult.Conflict("A user with this email address already exists.");
        }

        var existingPerson = await dbContext.People
            .AsNoTracking()
            .AnyAsync(p => p.TaxId == taxId || p.Email == email, cancellationToken);

        if (existingPerson)
        {
            return AuthOperationResult.Conflict("A person with this taxId or email already exists.");
        }

        var now = timeProvider.GetUtcNow();
        var displayName = string.IsNullOrWhiteSpace(request.FullName)
            ? email.Value
            : request.FullName.Trim();

        var person = Person.Create(displayName, taxId, email, now);
        dbContext.People.Add(person);
        await dbContext.SaveChangesAsync(cancellationToken);

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email.Value,
            Email = email.Value,
            EmailConfirmed = true,
            FullName = displayName,
            PersonId = person.Id
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            dbContext.People.Remove(person);
            await dbContext.SaveChangesAsync(cancellationToken);

            if (createResult.Errors.Any(e =>
                    e.Code is nameof(IdentityErrorDescriber.DuplicateEmail) or nameof(IdentityErrorDescriber.DuplicateUserName)))
            {
                return AuthOperationResult.Conflict("A user with this email address already exists.");
            }

            var errors = new Dictionary<string, string[]>(StringComparer.Ordinal)
            {
                ["password"] = createResult.Errors.Select(e => e.Description).ToArray()
            };
            return AuthOperationResult.FailedValidation(errors);
        }

        await EnsureRoleExistsAsync(AppRoles.NewUser);
        await userManager.AddToRoleAsync(user, AppRoles.NewUser);

        var roles = new[] { AppRoles.NewUser };
        var token = jwtTokenGenerator.GenerateToken(user.Id, email.Value, roles, person.Id, partnerId: null);

        return AuthOperationResult.Success(new AuthResponse(
            token.AccessToken,
            token.ExpiresAt,
            user.Id,
            email.Value,
            roles,
            person.Id,
            PartnerId: null));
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
        var partnerId = await dbContext.Partners
            .AsNoTracking()
            .Where(p => p.UserId == user.Id && p.DeletedAt == null)
            .Select(p => (Guid?)p.Id)
            .FirstOrDefaultAsync(cancellationToken);

        var token = jwtTokenGenerator.GenerateToken(
            user.Id,
            user.Email ?? normalizedEmail,
            roles,
            user.PersonId,
            partnerId);

        return new AuthResponse(
            token.AccessToken,
            token.ExpiresAt,
            user.Id,
            user.Email ?? normalizedEmail,
            roles,
            user.PersonId,
            partnerId);
    }

    private async Task EnsureRoleExistsAsync(string roleName)
    {
        if (!await roleManager.RoleExistsAsync(roleName))
        {
            await roleManager.CreateAsync(new IdentityRole<Guid>(roleName));
        }
    }
}
