using Partnership.Domain.Common;

namespace Partnership.Domain.ValueObjects;

public sealed record TaxId
{
    public const int MaxLength = 32;

    public string Value { get; }

    private TaxId(string value)
    {
        Value = value;
    }

    public static string Normalize(string? rawTaxId)
    {
        if (string.IsNullOrWhiteSpace(rawTaxId))
        {
            return string.Empty;
        }

        return new string(rawTaxId.Where(char.IsLetterOrDigit).ToArray());
    }

    public static TaxId Create(string? rawTaxId)
    {
        var normalized = Normalize(rawTaxId);
        if (normalized.Length == 0)
        {
            throw new DomainException(
                "tax_id.required",
                "TaxId is required and must contain alphanumeric characters.");
        }

        if (normalized.Length > MaxLength)
        {
            throw new DomainException(
                "tax_id.too_long",
                $"TaxId must not exceed {MaxLength} alphanumeric characters.");
        }

        return new TaxId(normalized);
    }

    public static bool TryCreate(string? rawTaxId, out TaxId? taxId)
    {
        var normalized = Normalize(rawTaxId);
        if (normalized.Length == 0 || normalized.Length > MaxLength)
        {
            taxId = null;
            return false;
        }

        taxId = new TaxId(normalized);
        return true;
    }

    public override string ToString() => Value;
}
