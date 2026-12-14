using FluentValidation;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Domain.Campaigns;
using Partnership.Domain.CapTable;
using Partnership.Domain.Common;

namespace Partnership.Application.Campaigns.Commands;

public sealed record ApproveAdhesionCommand(
    Guid AdhesionId,
    Guid? ActorUserId = null,
    string? ActorEmail = null);

public sealed record RejectAdhesionCommand(Guid AdhesionId, string Reason);

public sealed class RejectAdhesionCommandValidator : AbstractValidator<RejectAdhesionCommand>
{
    public RejectAdhesionCommandValidator()
    {
        RuleFor(x => x.AdhesionId).NotEmpty().WithErrorCode("adhesion.id_required");
        RuleFor(x => x.Reason)
            .NotEmpty()
            .WithErrorCode("adhesion.rejection_reason_required")
            .Must(reason => !string.IsNullOrWhiteSpace(reason) && reason.Trim().Length >= AdhesionRequest.MinRejectionReasonLength)
            .WithErrorCode("adhesion.rejection_reason_too_short")
            .WithMessage($"Rejection reason must be at least {AdhesionRequest.MinRejectionReasonLength} characters.")
            .Must(reason => string.IsNullOrWhiteSpace(reason) || reason.Trim().Length <= AdhesionRequest.MaxRejectionReasonLength)
            .WithErrorCode("adhesion.rejection_reason_too_long")
            .WithMessage($"Rejection reason must not exceed {AdhesionRequest.MaxRejectionReasonLength} characters.");
    }
}

public sealed class ApproveAdhesionCommandHandler(
    IAdhesionRepository adhesionRepository,
    ICampaignRepository campaignRepository,
    ICapTableLedgerRepository ledgerRepository,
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
        var totalAuthorizedBefore = await ledgerRepository.GetCurrentTotalAuthorizedAsync(cancellationToken);
        var distributedBefore = await ledgerRepository.GetCurrentDistributedQuotasAsync(cancellationToken);
        var actorName = await ledgerRepository.ResolveActorDisplayNameAsync(
            command.ActorUserId,
            command.ActorEmail,
            cancellationToken);

        campaign.ReserveQuotas(adhesion.RequestedQuotas, now);
        adhesion.Approve(now);
        await adhesionRepository.AddOrUpdateCapTableQuotasAsync(
            adhesion.PartnerId,
            adhesion.RequestedQuotas,
            now,
            cancellationToken);

        var settledSlices = await campaignRepository.SettleAdhesionLotsAsync(
            campaign.Id,
            adhesion.PartnerId,
            adhesion.RequestedQuotas,
            campaign.UnitPrice,
            campaign.Name,
            now,
            cancellationToken);

        if (totalAuthorizedBefore >= distributedBefore + adhesion.RequestedQuotas)
        {
            if (settledSlices.Count == 0)
            {
                var ledgerEntry = CapTableLedgerEntry.CreateAdhesionAllocation(
                    partnerId: adhesion.PartnerId,
                    adhesionId: adhesion.Id,
                    quantity: adhesion.RequestedQuotas,
                    unitValue: campaign.UnitPrice,
                    actorUserId: command.ActorUserId,
                    actorDisplayName: actorName,
                    totalAuthorizedBefore: totalAuthorizedBefore,
                    distributedBefore: distributedBefore,
                    notes: $"Approved adhesion for campaign '{campaign.Name}'.",
                    occurredAt: now);

                await ledgerRepository.AddAsync(ledgerEntry, cancellationToken);
            }
            else
            {
                var runningDistributed = distributedBefore;
                foreach (var slice in settledSlices)
                {
                    var ledgerEntry = CapTableLedgerEntry.CreateAdhesionAllocation(
                        partnerId: adhesion.PartnerId,
                        adhesionId: adhesion.Id,
                        quantity: slice.Quantity,
                        unitValue: campaign.UnitPrice,
                        actorUserId: command.ActorUserId,
                        actorDisplayName: actorName,
                        totalAuthorizedBefore: totalAuthorizedBefore,
                        distributedBefore: runningDistributed,
                        notes: $"Approved adhesion for campaign '{campaign.Name}' (lot {slice.SourceLotId}).",
                        occurredAt: now,
                        sourceLotId: slice.SourceLotId,
                        targetLotId: slice.TargetLotId);

                    await ledgerRepository.AddAsync(ledgerEntry, cancellationToken);
                    runningDistributed += slice.Quantity;
                }
            }
        }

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
