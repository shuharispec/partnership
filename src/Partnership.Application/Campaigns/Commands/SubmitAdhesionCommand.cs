using FluentValidation;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;

namespace Partnership.Application.Campaigns.Commands;

public sealed record SubmitAdhesionCommand(
    Guid CampaignId,
    string UserId,
    string PartnerName,
    long RequestedQuotas);

public sealed class SubmitAdhesionCommandValidator : AbstractValidator<SubmitAdhesionCommand>
{
    public SubmitAdhesionCommandValidator()
    {
        RuleFor(x => x.CampaignId).NotEmpty();
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.RequestedQuotas).GreaterThan(0);
    }
}

public sealed class SubmitAdhesionCommandHandler(
    ICampaignRepository campaignRepository,
    IAdhesionRepository adhesionRepository,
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

        var existingPending = await adhesionRepository.GetPendingByCampaignAndUserAsync(
            command.CampaignId,
            command.UserId,
            cancellationToken);

        if (existingPending is not null)
        {
            throw new DomainException(
                "adhesion.duplicate_pending",
                "You already have a Pending adhesion request for this campaign.");
        }

        var adhesion = AdhesionRequest.Create(
            campaign,
            command.UserId,
            command.PartnerName,
            command.RequestedQuotas,
            timeProvider.GetUtcNow());

        await adhesionRepository.AddAsync(adhesion, cancellationToken);
        await adhesionRepository.SaveChangesAsync(cancellationToken);

        return AdhesionRequestDto.FromEntity(adhesion);
    }
}
