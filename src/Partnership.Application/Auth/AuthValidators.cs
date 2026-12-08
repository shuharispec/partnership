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
            .WithMessage("Email is required.")
            .Must(email =>
            {
                var normalized = Email.Normalize(email);
                return normalized.Length == 0 || Email.IsValid(normalized);
            })
            .WithMessage($"Email must be a valid email address up to {Email.MaxLength} characters.");

        RuleFor(x => x.TaxId)
            .Must(taxId => Domain.ValueObjects.TaxId.Normalize(taxId).Length > 0)
            .WithMessage("TaxId is required and must contain alphanumeric characters.")
            .Must(taxId => Domain.ValueObjects.TaxId.Normalize(taxId).Length <= Domain.ValueObjects.TaxId.MaxLength)
            .WithMessage($"TaxId must not exceed {Domain.ValueObjects.TaxId.MaxLength} alphanumeric characters.");

        RuleFor(x => x.Password)
            .NotEmpty()
            .WithMessage("Password is required.")
            .MinimumLength(MinPasswordLength)
            .WithMessage($"Password must be at least {MinPasswordLength} characters long.")
            .Matches("[A-Z]")
            .WithMessage("Password must contain at least one uppercase letter.")
            .Matches("[a-z]")
            .WithMessage("Password must contain at least one lowercase letter.")
            .Matches("[0-9]")
            .WithMessage("Password must contain at least one digit.");

        RuleFor(x => x.FullName)
            .MaximumLength(150)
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
            .WithMessage("Email is required.")
            .Must(email =>
            {
                var normalized = Email.Normalize(email);
                return normalized.Length == 0 || Email.IsValid(normalized);
            })
            .WithMessage($"Email must be a valid email address up to {Email.MaxLength} characters.");

        RuleFor(x => x.Password)
            .NotEmpty()
            .WithMessage("Password is required.");
    }
}
