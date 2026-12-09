using FluentValidation;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;

namespace Partnership.Application.Campaigns.Commands;

public sealed record ApproveAdhesionCommand(Guid AdhesionId);

public sealed record RejectAdhesionCommand(Guid AdhesionId, string Reason);

public sealed class RejectAdhesionCommandValidator : AbstractValidator<RejectAdhesionCommand>
{
    public RejectAdhesionCommandValidator()
    {
        RuleFor(x => x.AdhesionId).NotEmpty();
        RuleFor(x => x.Reason)
            .NotEmpty()
            .Must(reason => !string.IsNullOrWhiteSpace(reason) && reason.Trim().Length >= AdhesionRequest.MinRejectionReasonLength)
            .WithMessage($"Rejection reason must be at least {AdhesionRequest.MinRejectionReasonLength} characters.")
            .Must(reason => string.IsNullOrWhiteSpace(reason) || reason.Trim().Length <= AdhesionRequest.MaxRejectionReasonLength)
            .WithMessage($"Rejection reason must not exceed {AdhesionRequest.MaxRejectionReasonLength} characters.");
    }
}

public sealed class ApproveAdhesionCommandHandler(
    IAdhesionRepository adhesionRepository,
    ICampaignRepository campaignRepository,
    TimeProvider timeProvider)
    : ICommandHandler<ApproveAdhesionCommand, AdhesionQueueItemDto?>
{
    public async Task<AdhesionQueueItemDto?> HandleAsync(
        ApproveAdhesionCommand command,
        CancellationToken cancellationToken = default)
    {
        var adhesion = await adhesionRepository.GetByIdAsync(command.AdhesionId, cancellationToken);
        if (adhesion is null)
        {
            return null;
        }

        if (adhesion.Status != AdhesionStatus.Pending)
        {
            throw new DomainException(
                "adhesion.not_pending",
                "Only Pending adhesion requests can be approved.");
        }

        var campaign = await campaignRepository.GetByIdAsync(adhesion.CampaignId, cancellationToken);
        if (campaign is null)
        {
            return null;
        }

        var now = timeProvider.GetUtcNow();
        campaign.ReserveQuotas(adhesion.RequestedQuotas, now);
        adhesion.Approve(now);
        await adhesionRepository.AddOrUpdateCapTableQuotasAsync(
            adhesion.PartnerId,
            adhesion.RequestedQuotas,
            now,
            cancellationToken);

        await adhesionRepository.SaveChangesAsync(cancellationToken);

        return AdhesionQueueItemDto.FromEntities(adhesion, campaign);
    }
}

public sealed class RejectAdhesionCommandHandler(
    IAdhesionRepository adhesionRepository,
    ICampaignRepository campaignRepository,
    TimeProvider timeProvider)
    : ICommandHandler<RejectAdhesionCommand, AdhesionQueueItemDto?>
{
    public async Task<AdhesionQueueItemDto?> HandleAsync(
        RejectAdhesionCommand command,
        CancellationToken cancellationToken = default)
    {
        var adhesion = await adhesionRepository.GetByIdAsync(command.AdhesionId, cancellationToken);
        if (adhesion is null)
        {
            return null;
        }

        var campaign = await campaignRepository.GetByIdAsync(adhesion.CampaignId, cancellationToken);
        if (campaign is null)
        {
            return null;
        }

        adhesion.Reject(command.Reason, timeProvider.GetUtcNow());
        await adhesionRepository.SaveChangesAsync(cancellationToken);

        return AdhesionQueueItemDto.FromEntities(adhesion, campaign);
    }
}
