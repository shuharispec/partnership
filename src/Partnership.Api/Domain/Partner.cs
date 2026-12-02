namespace Partnership.Api.Domain;

public sealed class Partner
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string TaxId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public PartnerTier Tier { get; set; }
    public PartnerStatus Status { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }

    public static string NormalizeTaxId(string? rawTaxId)
    {
        if (string.IsNullOrWhiteSpace(rawTaxId))
        {
            return string.Empty;
        }

        return new string(rawTaxId.Where(char.IsLetterOrDigit).ToArray());
    }

    public static string NormalizeEmail(string? rawEmail)
    {
        return string.IsNullOrWhiteSpace(rawEmail)
            ? string.Empty
            : rawEmail.Trim();
    }
}
