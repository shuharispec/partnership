using Partnership.Domain.Partners;

namespace Partnership.Api.Contracts;

public sealed record PartnerListQuery(
    string? Search = null,
    PartnerTier? Tier = null,
    PartnerStatus? Status = null,
    int Page = 1,
    int PageSize = 20);
