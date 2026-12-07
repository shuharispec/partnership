using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns;

public sealed record CampaignDto(
    Guid Id,
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    long TotalQuotas,
    long RemainingQuotas,
    decimal UnitPrice,
    int VestingMonths,
    int LockUpMonths,
    string Status)
{
    public static CampaignDto FromEntity(Campaign entity) => new(
        entity.Id,
        entity.Name,
        entity.StartDate,
        entity.EndDate,
        entity.TotalQuotas,
        entity.RemainingQuotas,
        entity.UnitPrice,
        entity.VestingMonths,
        entity.LockUpMonths,
        entity.Status.ToString());
}

public sealed record CampaignsSummaryDto(
    IReadOnlyList<CampaignDto> Items,
    long AvailableInTreasury);
