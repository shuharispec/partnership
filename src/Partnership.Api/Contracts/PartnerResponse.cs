using Partnership.Domain.Partners;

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
        partner.TaxId.Value,
        partner.Email.Value,
        partner.Tier,
        partner.Status,
        partner.CreatedAt,
        partner.UpdatedAt);
}
