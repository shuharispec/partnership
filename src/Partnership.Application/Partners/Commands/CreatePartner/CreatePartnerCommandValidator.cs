using FluentValidation;

namespace Partnership.Application.Partners.Commands.CreatePartner;

public sealed class CreatePartnerCommandValidator : AbstractValidator<CreatePartnerCommand>
{
    public CreatePartnerCommandValidator()
    {
        RuleFor(x => x.PersonId)
            .NotEmpty()
            .WithMessage("PersonId is required.");

        RuleFor(x => x.Tier)
            .IsInEnum()
            .WithMessage("Tier must be one of: Bronze, Silver, Gold.");

        RuleFor(x => x.Status)
            .Must(status => !status.HasValue || Enum.IsDefined(status.Value))
            .WithMessage("Status must be one of: Pending, Active, Suspended.");
    }
}
