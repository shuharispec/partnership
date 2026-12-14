using FluentValidation;
using Partnership.Domain.Partners;

namespace Partnership.Application.Partners.Queries.GetPartners;

public sealed class GetPartnersQueryValidator : AbstractValidator<GetPartnersQuery>
{
    public GetPartnersQueryValidator()
    {
        RuleFor(x => x.Page)
            .Must(page => !page.HasValue || page.Value >= 1)
            .WithErrorCode("partner.page_invalid")
            .WithMessage("Page must be greater than or equal to 1.");

        RuleFor(x => x.PageSize)
            .Must(pageSize => !pageSize.HasValue || (pageSize.Value >= 1 && pageSize.Value <= GetPartnersQuery.MaxPageSize))
            .WithErrorCode("partner.page_size_invalid")
            .WithMessage($"PageSize must be between 1 and {GetPartnersQuery.MaxPageSize}.");

        RuleFor(x => x.Tier)
            .Must(BeValidTierOrEmpty)
            .WithErrorCode("partner.tier_invalid")
            .WithMessage("Tier must be one of: Bronze, Silver, Gold.");

        RuleFor(x => x.Status)
            .Must(BeValidStatusOrEmpty)
            .WithErrorCode("partner.status_invalid")
            .WithMessage("Status must be one of: Pending, Active, Suspended.");
    }

    private static bool BeValidTierOrEmpty(string? rawTier)
    {
        if (string.IsNullOrWhiteSpace(rawTier))
        {
            return true;
        }

        return Enum.TryParse<PartnerTier>(rawTier.Trim(), ignoreCase: true, out var tier)
            && Enum.IsDefined(tier);
    }

    private static bool BeValidStatusOrEmpty(string? rawStatus)
    {
        if (string.IsNullOrWhiteSpace(rawStatus))
        {
            return true;
        }

        return Enum.TryParse<PartnerStatus>(rawStatus.Trim(), ignoreCase: true, out var status)
            && Enum.IsDefined(status);
    }
}
