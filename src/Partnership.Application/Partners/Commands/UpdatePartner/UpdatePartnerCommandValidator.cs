using FluentValidation;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Partners.Commands.UpdatePartner;

public sealed class UpdatePartnerCommandValidator : AbstractValidator<UpdatePartnerCommand>
{
    public UpdatePartnerCommandValidator()
    {
        RuleFor(x => x.Id)
            .NotEmpty()
            .WithErrorCode("partner.id_required")
            .WithMessage("Partner Id is required.");

        RuleFor(x => x.Name)
            .Must(name => !string.IsNullOrWhiteSpace(name))
            .WithErrorCode("partner.name_required")
            .WithMessage("Name is required.")
            .Must(name => (name?.Trim().Length ?? 0) <= Person.MaxNameLength)
            .WithErrorCode("partner.name_too_long")
            .WithMessage($"Name must not exceed {Person.MaxNameLength} characters.");

        RuleFor(x => x.TaxId)
            .Must(taxId => TaxId.Normalize(taxId).Length > 0)
            .WithErrorCode("partner.tax_id_required")
            .WithMessage("TaxId is required and must contain alphanumeric characters.")
            .Must(taxId => TaxId.Normalize(taxId).Length <= TaxId.MaxLength)
            .WithErrorCode("partner.tax_id_too_long")
            .WithMessage($"TaxId must not exceed {TaxId.MaxLength} alphanumeric characters.");

        RuleFor(x => x.Email)
            .Must(email => Email.Normalize(email).Length > 0)
            .WithErrorCode("partner.email_required")
            .WithMessage("Email is required.")
            .Must(email =>
            {
                var normalized = Email.Normalize(email);
                return normalized.Length == 0 || (normalized.Length <= Email.MaxLength && Email.IsValid(normalized));
            })
            .WithErrorCode("partner.email_invalid")
            .WithMessage($"Email must be a valid email address up to {Email.MaxLength} characters.");

        RuleFor(x => x.Tier)
            .IsInEnum()
            .WithErrorCode("partner.tier_invalid")
            .WithMessage("Tier must be one of: Bronze, Silver, Gold.");

        RuleFor(x => x.Status)
            .IsInEnum()
            .WithErrorCode("partner.status_invalid")
            .WithMessage("Status must be one of: Pending, Active, Suspended.");
    }
}
