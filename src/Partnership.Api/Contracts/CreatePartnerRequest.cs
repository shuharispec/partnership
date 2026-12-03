using Partnership.Domain.Partners;

namespace Partnership.Api.Contracts;

public sealed record CreatePartnerRequest(
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus? Status = null);
