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
    int LockUpMonths);

public sealed record UpdateCampaignCommand(
    Guid Id,
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    long TotalQuotas,
    decimal UnitPrice,
    int VestingMonths,
    int LockUpMonths);

public sealed record PublishCampaignCommand(Guid Id);
public sealed record CloseCampaignCommand(Guid Id);

public sealed class CreateCampaignCommandValidator : AbstractValidator<CreateCampaignCommand>
{
    public CreateCampaignCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Campaign.MaxNameLength);
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate)
            .WithMessage("End date must be on or after start date.");
        RuleFor(x => x.TotalQuotas).GreaterThan(0);
        RuleFor(x => x.UnitPrice).GreaterThan(0);
        RuleFor(x => x.VestingMonths).GreaterThanOrEqualTo(0);
        RuleFor(x => x.LockUpMonths).GreaterThanOrEqualTo(0);
    }
}

public sealed class UpdateCampaignCommandValidator : AbstractValidator<UpdateCampaignCommand>
{
    public UpdateCampaignCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Campaign.MaxNameLength);
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate)
            .WithMessage("End date must be on or after start date.");
        RuleFor(x => x.TotalQuotas).GreaterThan(0);
        RuleFor(x => x.UnitPrice).GreaterThan(0);
        RuleFor(x => x.VestingMonths).GreaterThanOrEqualTo(0);
        RuleFor(x => x.LockUpMonths).GreaterThanOrEqualTo(0);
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

        var campaign = Campaign.Create(
            command.Name,
            command.StartDate,
            command.EndDate,
            command.TotalQuotas,
            command.UnitPrice,
            command.VestingMonths,
            command.LockUpMonths,
            DateTimeOffset.UtcNow);

        await repository.AddAsync(campaign, cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        return CampaignDto.FromEntity(campaign);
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

        campaign.UpdateDraft(
            command.Name,
            command.StartDate,
            command.EndDate,
            command.TotalQuotas,
            command.UnitPrice,
            command.VestingMonths,
            command.LockUpMonths,
            DateTimeOffset.UtcNow);

        await repository.SaveChangesAsync(cancellationToken);
        return CampaignDto.FromEntity(campaign);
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
