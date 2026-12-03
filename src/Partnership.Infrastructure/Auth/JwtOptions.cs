namespace Partnership.Infrastructure.Auth;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";
    public const int MinSigningKeyLength = 32;

    public string Issuer { get; set; } = "Partnership.Api";
    public string Audience { get; set; } = "Partnership.Client";
    public string SigningKey { get; set; } = string.Empty;
    public int ExpirationMinutes { get; set; } = 60;

    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Issuer))
        {
            throw new InvalidOperationException("JWT configuration 'Jwt:Issuer' is missing or empty.");
        }

        if (string.IsNullOrWhiteSpace(Audience))
        {
            throw new InvalidOperationException("JWT configuration 'Jwt:Audience' is missing or empty.");
        }

        if (string.IsNullOrWhiteSpace(SigningKey) || SigningKey.Length < MinSigningKeyLength)
        {
            throw new InvalidOperationException(
                $"JWT configuration 'Jwt:SigningKey' must be at least {MinSigningKeyLength} characters long.");
        }

        if (ExpirationMinutes <= 0)
        {
            throw new InvalidOperationException("JWT configuration 'Jwt:ExpirationMinutes' must be greater than zero.");
        }
    }
}
