using Partnership.Domain.Partners;

namespace Partnership.Application.Partners.Commands.UpdatePartner;

public sealed record UpdatePartnerCommand(
    Guid Id,
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus Status);
