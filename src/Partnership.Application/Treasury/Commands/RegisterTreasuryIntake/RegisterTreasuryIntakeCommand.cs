using FluentValidation;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.Treasury;

namespace Partnership.Application.Treasury.Commands.RegisterTreasuryIntake;

public sealed record RegisterTreasuryIntakeCommand(
    long TotalQuotas,
    decimal UnitAccountingValue,
    DateOnly AcquisitionDate,
    QuotaLotOrigin Origin,
    string? Notes);

public sealed class RegisterTreasuryIntakeCommandValidator : AbstractValidator<RegisterTreasuryIntakeCommand>
{
    public RegisterTreasuryIntakeCommandValidator()
    {
        RuleFor(x => x.TotalQuotas)
            .GreaterThan(0)
            .WithMessage("Total quotas must be greater than zero.");

        RuleFor(x => x.UnitAccountingValue)
            .GreaterThanOrEqualTo(0)
            .WithMessage("Unit accounting value cannot be negative.");

        RuleFor(x => x.Origin)
            .IsInEnum()
            .WithMessage("Invalid quota lot origin.");

        RuleFor(x => x.AcquisitionDate)
            .Must(d => d <= DateOnly.FromDateTime(DateTimeOffset.UtcNow.UtcDateTime))
            .WithMessage("Acquisition date cannot be in the future.");

        RuleFor(x => x.Notes)
            .MaximumLength(1000);
    }
}

public sealed class RegisterTreasuryIntakeCommandHandler(
    ITreasuryRepository repository,
    IValidator<RegisterTreasuryIntakeCommand> validator)
    : ICommandHandler<RegisterTreasuryIntakeCommand, QuotaLotDto>
{
    public async Task<QuotaLotDto> HandleAsync(
        RegisterTreasuryIntakeCommand command,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(command, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var lot = QuotaLot.CreateTreasuryIntake(
            command.TotalQuotas,
            command.UnitAccountingValue,
            command.AcquisitionDate,
            command.Origin,
            command.Notes,
            now);

        var equity = await repository.GetOrCreateCompanyEquityAsync(now, cancellationToken);
        equity.ApplyDelta(command.TotalQuotas, now);

        await repository.AddLotAsync(lot, cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        return new QuotaLotDto(
            lot.Id,
            lot.OwnerType.ToString(),
            lot.PartnerId,
            PartnerName: null,
            lot.TotalQuotas,
            lot.AvailableQuotas,
            lot.LockedQuotas,
            lot.InNegotiationQuotas,
            lot.UnitAccountingValue,
            lot.AcquisitionDate,
            lot.Origin.ToString(),
            lot.Status.ToString(),
            lot.Notes,
            lot.CreatedAt,
            lot.UpdatedAt);
    }
}
