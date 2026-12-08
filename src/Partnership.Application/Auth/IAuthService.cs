namespace Partnership.Application.Auth;

public interface IAuthService
{
    Task<AuthOperationResult> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken);

    Task<AuthResponse?> LoginAsync(LoginRequest request, CancellationToken cancellationToken);
}

public interface IJwtTokenGenerator
{
    AuthToken GenerateToken(
        Guid userId,
        string email,
        IReadOnlyList<string> roles,
        Guid personId,
        Guid? partnerId = null);
}
