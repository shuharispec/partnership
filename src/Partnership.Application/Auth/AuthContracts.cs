namespace Partnership.Application.Auth;

public sealed record RegisterRequest(
    string Email,
    string Password,
    string TaxId,
    string? FullName = null);

public sealed record LoginRequest(string Email, string Password);

public sealed record AuthResponse(
    string AccessToken,
    DateTimeOffset ExpiresAt,
    Guid UserId,
    string Email,
    IReadOnlyList<string> Roles,
    Guid PersonId,
    Guid? PartnerId = null);

public sealed record AuthToken(string AccessToken, DateTimeOffset ExpiresAt);

public sealed record AuthOperationResult(
    AuthResponse? Response,
    bool IsConflict = false,
    string? ConflictDetail = null,
    IReadOnlyDictionary<string, string[]>? ValidationErrors = null)
{
    public bool Succeeded => Response is not null;

    public static AuthOperationResult Success(AuthResponse response) => new(response);

    public static AuthOperationResult Conflict(string? detail = null) => new(null, IsConflict: true, ConflictDetail: detail);

    public static AuthOperationResult FailedValidation(IReadOnlyDictionary<string, string[]> errors) =>
        new(null, ValidationErrors: errors);
}
