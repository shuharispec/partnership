using Partnership.Domain.Partners;
using Partnership.Domain.People;

namespace Partnership.Application.Partners;

public sealed record PartnerDto(
    Guid Id,
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    Guid UserId = default,
    Guid PersonId = default)
{
    public static PartnerDto FromEntities(Partner partner, Person person) => new(
        partner.Id,
        person.Name,
        person.TaxId.Value,
        person.Email.Value,
        partner.Tier,
        partner.Status,
        partner.CreatedAt,
        partner.UpdatedAt,
        partner.UserId,
        person.Id);
}
