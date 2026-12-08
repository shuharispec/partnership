using Partnership.Domain.Partners;

namespace Partnership.Api.Contracts;

public sealed record CreatePartnerRequest(
    Guid PersonId,
    PartnerTier Tier,
    PartnerStatus? Status = null);
