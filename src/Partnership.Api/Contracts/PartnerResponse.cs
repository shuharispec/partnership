using Partnership.Application.Partners;
using Partnership.Domain.Partners;
using Partnership.Domain.People;

namespace Partnership.Api.Contracts;

public sealed record PartnerResponse(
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
    public static PartnerResponse FromEntities(Partner partner, Person person) => new(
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

    public static PartnerResponse FromDto(PartnerDto dto) => new(
        dto.Id,
        dto.Name,
        dto.TaxId,
        dto.Email,
        dto.Tier,
        dto.Status,
        dto.CreatedAt,
        dto.UpdatedAt,
        dto.UserId,
        dto.PersonId);
}
