using Partnership.Domain.Partners;

namespace Partnership.Application.Partners.Commands.CreatePartner;

public sealed record CreatePartnerCommand(
    Guid PersonId,
    PartnerTier Tier,
    PartnerStatus? Status = null);
