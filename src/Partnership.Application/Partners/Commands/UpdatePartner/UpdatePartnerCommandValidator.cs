using FluentValidation;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Partners.Commands.UpdatePartner;

public sealed class UpdatePartnerCommandValidator : AbstractValidator<UpdatePartnerCommand>
{
    public UpdatePartnerCommandValidator()
    {
        RuleFor(x => x.Id)
            .NotEmpty()
            .WithMessage("Partner Id is required.");

        RuleFor(x => x.Name)
            .Must(name => !string.IsNullOrWhiteSpace(name))
            .WithMessage("Name is required.")
            .Must(name => (name?.Trim().Length ?? 0) <= Partner.MaxNameLength)
            .WithMessage($"Name must not exceed {Partner.MaxNameLength} characters.");

        RuleFor(x => x.TaxId)
            .Must(taxId => TaxId.Normalize(taxId).Length > 0)
            .WithMessage("TaxId is required and must contain alphanumeric characters.")
            .Must(taxId => TaxId.Normalize(taxId).Length <= TaxId.MaxLength)
            .WithMessage($"TaxId must not exceed {TaxId.MaxLength} alphanumeric characters.");

        RuleFor(x => x.Email)
            .Must(email => Email.Normalize(email).Length > 0)
            .WithMessage("Email is required.")
            .Must(email =>
            {
                var normalized = Email.Normalize(email);
                return normalized.Length == 0 || (normalized.Length <= Email.MaxLength && Email.IsValid(normalized));
            })
            .WithMessage($"Email must be a valid email address up to {Email.MaxLength} characters.");

        RuleFor(x => x.Tier)
            .IsInEnum()
            .WithMessage("Tier must be one of: Bronze, Silver, Gold.");

        RuleFor(x => x.Status)
            .IsInEnum()
            .WithMessage("Status must be one of: Pending, Active, Suspended.");
    }
}
