using Partnership.Domain.Partners;

namespace Partnership.Application.People;

public sealed record PersonSummaryDto(
    Guid Id,
    string Name,
    string TaxId,
    string Email,
    Guid UserId,
    IReadOnlyList<string> Roles,
    Guid? PartnerId,
    PartnerTier? PartnerTier = null,
    PartnerStatus? PartnerStatus = null);
