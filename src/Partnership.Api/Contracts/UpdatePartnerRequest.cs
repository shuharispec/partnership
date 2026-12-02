using Partnership.Api.Domain;

namespace Partnership.Api.Contracts;

public sealed record UpdatePartnerRequest(
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus Status);
