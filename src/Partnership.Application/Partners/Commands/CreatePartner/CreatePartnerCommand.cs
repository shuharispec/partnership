using Partnership.Domain.Partners;

namespace Partnership.Application.Partners.Commands.CreatePartner;

public sealed record CreatePartnerCommand(
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus? Status = null);
