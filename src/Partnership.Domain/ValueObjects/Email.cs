using System.Net.Mail;
using Partnership.Domain.Common;

namespace Partnership.Domain.ValueObjects;

public sealed record Email
{
    public const int MaxLength = 254;

    public string Value { get; }

    public string NormalizedValue => Value.ToLowerInvariant();

    private Email(string value)
    {
        Value = value;
    }

    public static string Normalize(string? rawEmail)
    {
        return string.IsNullOrWhiteSpace(rawEmail)
            ? string.Empty
            : rawEmail.Trim().ToLowerInvariant();
    }

    public static bool IsValid(string? rawEmail)
    {
        var normalized = Normalize(rawEmail);
        if (normalized.Length == 0 || normalized.Length > MaxLength || normalized.Any(char.IsWhiteSpace))
        {
            return false;
        }

        if (!MailAddress.TryCreate(normalized, out var address))
        {
            return false;
        }

        var atIndex = address.Address.IndexOf('@', StringComparison.Ordinal);
        return string.Equals(address.Address, normalized, StringComparison.Ordinal)
            && atIndex > 0
            && address.Address.IndexOf('.', atIndex) > atIndex + 1;
    }

    public static Email Create(string? rawEmail)
    {
        var normalized = Normalize(rawEmail);
        if (normalized.Length == 0)
        {
            throw new DomainException("email.required", "Email is required.");
        }

        if (normalized.Length > MaxLength || !IsValid(normalized))
        {
            throw new DomainException(
                "email.invalid",
                $"Email must be a valid email address up to {MaxLength} characters.");
        }

        return new Email(normalized);
    }

    public static bool TryCreate(string? rawEmail, out Email? email)
    {
        var normalized = Normalize(rawEmail);
        if (!IsValid(normalized))
        {
            email = null;
            return false;
        }

        email = new Email(normalized);
        return true;
    }

    public bool Equals(Email? other)
    {
        return other is not null
            && string.Equals(Value, other.Value, StringComparison.OrdinalIgnoreCase);
    }

    public override int GetHashCode()
    {
        return StringComparer.OrdinalIgnoreCase.GetHashCode(Value);
    }

    public override string ToString() => Value;
}
