using Partnership.Domain.Partners;

namespace Partnership.Application.Partners.Queries.GetPartners;

public sealed record GetPartnersQuery(
    string? Search = null,
    string? Tier = null,
    string? Status = null,
    int? Page = null,
    int? PageSize = null)
{
    public const int DefaultPage = 1;
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 100;

    public GetPartnersFilter ToFilter()
    {
        PartnerTier? parsedTier = !string.IsNullOrWhiteSpace(Tier)
            && Enum.TryParse<PartnerTier>(Tier.Trim(), ignoreCase: true, out var tierValue)
            && Enum.IsDefined(tierValue)
                ? tierValue
                : null;

        PartnerStatus? parsedStatus = !string.IsNullOrWhiteSpace(Status)
            && Enum.TryParse<PartnerStatus>(Status.Trim(), ignoreCase: true, out var statusValue)
            && Enum.IsDefined(statusValue)
                ? statusValue
                : null;

        return new GetPartnersFilter(
            Search: string.IsNullOrWhiteSpace(Search) ? null : Search.Trim(),
            Tier: parsedTier,
            Status: parsedStatus,
            Page: Page ?? DefaultPage,
            PageSize: PageSize ?? DefaultPageSize);
    }
}

public sealed record GetPartnersFilter(
    string? Search = null,
    PartnerTier? Tier = null,
    PartnerStatus? Status = null,
    int Page = GetPartnersQuery.DefaultPage,
    int PageSize = GetPartnersQuery.DefaultPageSize);
