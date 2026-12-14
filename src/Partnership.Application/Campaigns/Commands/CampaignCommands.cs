using FluentValidation;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;

namespace Partnership.Application.Campaigns.Commands;

public sealed record CreateCampaignCommand(
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    long TotalQuotas,
    decimal UnitPrice,
    int VestingMonths,
    int LockUpMonths,
    IReadOnlyList<CampaignLotAllocationInput>? LotAllocations = null);

public sealed record UpdateCampaignCommand(
    Guid Id,
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    long TotalQuotas,
    decimal UnitPrice,
    int VestingMonths,
    int LockUpMonths,
    IReadOnlyList<CampaignLotAllocationInput>? LotAllocations = null);

public sealed record PublishCampaignCommand(Guid Id);
public sealed record CloseCampaignCommand(Guid Id);

public sealed class CreateCampaignCommandValidator : AbstractValidator<CreateCampaignCommand>
{
    public CreateCampaignCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithErrorCode("campaign.name_required").MaximumLength(Campaign.MaxNameLength).WithErrorCode("campaign.name_too_long");
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate)
            .WithErrorCode("campaign.invalid_period")
            .WithMessage("End date must be on or after start date.");
        RuleFor(x => x.TotalQuotas).GreaterThan(0).WithErrorCode("campaign.total_quotas_invalid");
        RuleFor(x => x.UnitPrice).GreaterThan(0).WithErrorCode("campaign.unit_price_invalid");
        RuleFor(x => x.VestingMonths).GreaterThanOrEqualTo(0).WithErrorCode("campaign.vesting_months_invalid");
        RuleFor(x => x.LockUpMonths).GreaterThanOrEqualTo(0).WithErrorCode("campaign.lock_up_months_invalid");
        RuleFor(x => x.LotAllocations)
            .Must(list => list is null || list.Select(i => i.LotId).Distinct().Count() == list.Count)
            .WithErrorCode("campaign.duplicate_lot_allocation")
            .WithMessage("Duplicate lotId in lotAllocations is not allowed.");
        RuleForEach(x => x.LotAllocations).ChildRules(item =>
        {
            item.RuleFor(i => i.LotId).NotEmpty().WithErrorCode("campaign.lot_id_required");
            item.RuleFor(i => i.AllocatedQuotas).GreaterThan(0).WithErrorCode("campaign.allocated_quotas_invalid");
        });
    }
}

public sealed class UpdateCampaignCommandValidator : AbstractValidator<UpdateCampaignCommand>
{
    public UpdateCampaignCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().WithErrorCode("campaign.id_required");
        RuleFor(x => x.Name).NotEmpty().WithErrorCode("campaign.name_required").MaximumLength(Campaign.MaxNameLength).WithErrorCode("campaign.name_too_long");
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate)
            .WithErrorCode("campaign.invalid_period")
            .WithMessage("End date must be on or after start date.");
        RuleFor(x => x.TotalQuotas).GreaterThan(0).WithErrorCode("campaign.total_quotas_invalid");
        RuleFor(x => x.UnitPrice).GreaterThan(0).WithErrorCode("campaign.unit_price_invalid");
        RuleFor(x => x.VestingMonths).GreaterThanOrEqualTo(0).WithErrorCode("campaign.vesting_months_invalid");
        RuleFor(x => x.LockUpMonths).GreaterThanOrEqualTo(0).WithErrorCode("campaign.lock_up_months_invalid");
        RuleFor(x => x.LotAllocations)
            .Must(list => list is null || list.Select(i => i.LotId).Distinct().Count() == list.Count)
            .WithErrorCode("campaign.duplicate_lot_allocation")
            .WithMessage("Duplicate lotId in lotAllocations is not allowed.");
        RuleForEach(x => x.LotAllocations).ChildRules(item =>
        {
            item.RuleFor(i => i.LotId).NotEmpty().WithErrorCode("campaign.lot_id_required");
            item.RuleFor(i => i.AllocatedQuotas).GreaterThan(0).WithErrorCode("campaign.allocated_quotas_invalid");
        });
    }
}

public sealed class CreateCampaignCommandHandler(ICampaignRepository repository)
    : ICommandHandler<CreateCampaignCommand, CampaignDto>
{
    public async Task<CampaignDto> HandleAsync(CreateCampaignCommand command, CancellationToken cancellationToken = default)
    {
        var available = await repository.GetAvailableTreasuryQuotasAsync(null, cancellationToken);
        if (command.TotalQuotas > available)
        {
            throw new DomainException(
                "campaign.exceeds_treasury",
                $"Requested quotas ({command.TotalQuotas}) exceed available treasury balance ({available}).");
        }

        var now = DateTimeOffset.UtcNow;
        var campaign = Campaign.Create(
            command.Name,
            command.StartDate,
            command.EndDate,
            command.TotalQuotas,
            command.UnitPrice,
            command.VestingMonths,
            command.LockUpMonths,
            now);

        await repository.AddAsync(campaign, cancellationToken);
        var boundLots = await repository.ReplaceLotBindingsAsync(
            campaign.Id,
            command.TotalQuotas,
            command.LotAllocations,
            now,
            cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        return CampaignDto.FromEntity(campaign, boundLots);
    }
}

public sealed class UpdateCampaignCommandHandler(ICampaignRepository repository)
    : ICommandHandler<UpdateCampaignCommand, CampaignDto?>
{
    public async Task<CampaignDto?> HandleAsync(UpdateCampaignCommand command, CancellationToken cancellationToken = default)
    {
        var campaign = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (campaign is null) return null;

        var available = await repository.GetAvailableTreasuryQuotasAsync(campaign.Id, cancellationToken);
        if (command.TotalQuotas > available)
        {
            throw new DomainException(
                "campaign.exceeds_treasury",
                $"Requested quotas ({command.TotalQuotas}) exceed available treasury balance ({available}).");
        }

        var now = DateTimeOffset.UtcNow;
        campaign.UpdateDraft(
            command.Name,
            command.StartDate,
            command.EndDate,
            command.TotalQuotas,
            command.UnitPrice,
            command.VestingMonths,
            command.LockUpMonths,
            now);

        var boundLots = await repository.ReplaceLotBindingsAsync(
            campaign.Id,
            command.TotalQuotas,
            command.LotAllocations,
            now,
            cancellationToken);

        await repository.SaveChangesAsync(cancellationToken);
        return CampaignDto.FromEntity(campaign, boundLots);
    }
}

public sealed class PublishCampaignCommandHandler(ICampaignRepository repository)
    : ICommandHandler<PublishCampaignCommand, CampaignDto?>
{
    public async Task<CampaignDto?> HandleAsync(PublishCampaignCommand command, CancellationToken cancellationToken = default)
    {
        var campaign = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (campaign is null) return null;

        var available = await repository.GetAvailableTreasuryQuotasAsync(campaign.Id, cancellationToken);
        if (campaign.TotalQuotas > available)
        {
            throw new DomainException(
                "campaign.exceeds_treasury",
                $"Campaign quotas ({campaign.TotalQuotas}) exceed available treasury balance ({available}).");
        }

        await repository.ValidateBoundLotsForPublishAsync(campaign.Id, cancellationToken);
        campaign.Publish(DateTimeOffset.UtcNow);
        await repository.SaveChangesAsync(cancellationToken);
        return CampaignDto.FromEntity(campaign);
    }
}

public sealed class CloseCampaignCommandHandler(ICampaignRepository repository)
    : ICommandHandler<CloseCampaignCommand, CampaignDto?>
{
    public async Task<CampaignDto?> HandleAsync(CloseCampaignCommand command, CancellationToken cancellationToken = default)
    {
        var campaign = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (campaign is null) return null;

        campaign.Close(DateTimeOffset.UtcNow);
        await repository.SaveChangesAsync(cancellationToken);
        return CampaignDto.FromEntity(campaign);
    }
}
