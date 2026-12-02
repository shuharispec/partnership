using Partnership.Api.Domain;

namespace Partnership.Api.Contracts;

public sealed record PartnerResponse(
    Guid Id,
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static PartnerResponse FromEntity(Partner partner) => new(
        partner.Id,
        partner.Name,
        partner.TaxId,
        partner.Email,
        partner.Tier,
        partner.Status,
        partner.CreatedAt,
        partner.UpdatedAt);
}
