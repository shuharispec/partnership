using FluentValidation;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Auth;

public sealed class RegisterRequestValidator : AbstractValidator<RegisterRequest>
{
    public const int MinPasswordLength = 8;

    public RegisterRequestValidator()
    {
        RuleFor(x => x.Email)
            .Must(email => Email.Normalize(email).Length > 0)
            .WithErrorCode("auth.email_required")
            .WithMessage("Email is required.")
            .Must(email =>
            {
                var normalized = Email.Normalize(email);
                return normalized.Length == 0 || Email.IsValid(normalized);
            })
            .WithErrorCode("auth.email_invalid")
            .WithMessage($"Email must be a valid email address up to {Email.MaxLength} characters.");

        RuleFor(x => x.TaxId)
            .Must(taxId => Domain.ValueObjects.TaxId.Normalize(taxId).Length > 0)
            .WithErrorCode("auth.tax_id_required")
            .WithMessage("TaxId is required and must contain alphanumeric characters.")
            .Must(taxId => Domain.ValueObjects.TaxId.Normalize(taxId).Length <= Domain.ValueObjects.TaxId.MaxLength)
            .WithErrorCode("auth.tax_id_too_long")
            .WithMessage($"TaxId must not exceed {Domain.ValueObjects.TaxId.MaxLength} alphanumeric characters.");

        RuleFor(x => x.Password)
            .NotEmpty()
            .WithErrorCode("auth.password_required")
            .WithMessage("Password is required.")
            .MinimumLength(MinPasswordLength)
            .WithErrorCode("auth.password_too_short")
            .WithMessage($"Password must be at least {MinPasswordLength} characters long.")
            .Matches("[A-Z]")
            .WithErrorCode("auth.password_uppercase_required")
            .WithMessage("Password must contain at least one uppercase letter.")
            .Matches("[a-z]")
            .WithErrorCode("auth.password_lowercase_required")
            .WithMessage("Password must contain at least one lowercase letter.")
            .Matches("[0-9]")
            .WithErrorCode("auth.password_digit_required")
            .WithMessage("Password must contain at least one digit.");

        RuleFor(x => x.FullName)
            .MaximumLength(150)
            .WithErrorCode("auth.full_name_too_long")
            .WithMessage("FullName must not exceed 150 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.FullName));
    }
}

public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Email)
            .Must(email => Email.Normalize(email).Length > 0)
            .WithErrorCode("auth.email_required")
            .WithMessage("Email is required.")
            .Must(email =>
            {
                var normalized = Email.Normalize(email);
                return normalized.Length == 0 || Email.IsValid(normalized);
            })
            .WithErrorCode("auth.email_invalid")
            .WithMessage($"Email must be a valid email address up to {Email.MaxLength} characters.");

        RuleFor(x => x.Password)
            .NotEmpty()
            .WithErrorCode("auth.password_required")
            .WithMessage("Password is required.");
    }
}
