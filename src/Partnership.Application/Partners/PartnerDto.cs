using Partnership.Domain.Partners;

namespace Partnership.Application.Partners;

public sealed record PartnerDto(
    Guid Id,
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static PartnerDto FromEntity(Partner partner) => new(
        partner.Id,
        partner.Name,
        partner.TaxId.Value,
        partner.Email.Value,
        partner.Tier,
        partner.Status,
        partner.CreatedAt,
        partner.UpdatedAt);
}
