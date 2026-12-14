using FluentValidation;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;
using Partnership.Domain.Partners;

namespace Partnership.Application.Campaigns.Commands;

public sealed record SubmitAdhesionCommand(
    Guid CampaignId,
    Guid PartnerId,
    string PartnerName,
    long RequestedQuotas);

public sealed class SubmitAdhesionCommandValidator : AbstractValidator<SubmitAdhesionCommand>
{
    public SubmitAdhesionCommandValidator()
    {
        RuleFor(x => x.CampaignId).NotEmpty().WithErrorCode("adhesion.campaign_id_required");
        RuleFor(x => x.PartnerId).NotEmpty().WithErrorCode("adhesion.partner_id_required");
        RuleFor(x => x.RequestedQuotas).GreaterThan(0).WithErrorCode("adhesion.requested_quotas_invalid");
    }
}

public sealed class SubmitAdhesionCommandHandler(
    ICampaignRepository campaignRepository,
    IAdhesionRepository adhesionRepository,
    IPartnerRepository partnerRepository,
    TimeProvider timeProvider)
    : ICommandHandler<SubmitAdhesionCommand, AdhesionRequestDto?>
{
    public async Task<AdhesionRequestDto?> HandleAsync(
        SubmitAdhesionCommand command,
        CancellationToken cancellationToken = default)
    {
        var campaign = await campaignRepository.GetByIdAsync(command.CampaignId, cancellationToken);
        if (campaign is null)
        {
            return null;
        }

        var partner = await partnerRepository.GetByIdAsync(command.PartnerId, cancellationToken);
        if (partner is null || partner.Status != PartnerStatus.Active)
        {
            throw new DomainException(
                "adhesion.partner_not_active",
                "Only Active partners can submit adhesion requests.");
        }

        var existingPending = await adhesionRepository.GetPendingByCampaignAndPartnerAsync(
            command.CampaignId,
            command.PartnerId,
            cancellationToken);

        if (existingPending is not null)
        {
            throw new DomainException(
                "adhesion.duplicate_pending",
                "You already have a Pending adhesion request for this campaign.");
        }

        var adhesion = AdhesionRequest.Create(
            campaign,
            command.PartnerId,
            command.PartnerName,
            command.RequestedQuotas,
            timeProvider.GetUtcNow());

        await adhesionRepository.AddAsync(adhesion, cancellationToken);
        await adhesionRepository.SaveChangesAsync(cancellationToken);

        return AdhesionRequestDto.FromEntity(adhesion);
    }
}
