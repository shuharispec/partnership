using FluentValidation;

namespace Partnership.Application.Partners.Commands.CreatePartner;

public sealed class CreatePartnerCommandValidator : AbstractValidator<CreatePartnerCommand>
{
    public CreatePartnerCommandValidator()
    {
        RuleFor(x => x.PersonId)
            .NotEmpty()
            .WithErrorCode("partner.person_id_required")
            .WithMessage("PersonId is required.");

        RuleFor(x => x.Tier)
            .IsInEnum()
            .WithErrorCode("partner.tier_invalid")
            .WithMessage("Tier must be one of: Bronze, Silver, Gold.");

        RuleFor(x => x.Status)
            .Must(status => !status.HasValue || Enum.IsDefined(status.Value))
            .WithErrorCode("partner.status_invalid")
            .WithMessage("Status must be one of: Pending, Active, Suspended.");
    }
}
