using Partnership.Domain.Campaigns;

namespace Partnership.Application.Campaigns;

public sealed record CampaignLotAllocationInput(Guid LotId, long AllocatedQuotas);

public sealed record CampaignBoundLotDto(
    Guid LotId,
    string Origin,
    DateOnly AcquisitionDate,
    long AllocatedQuotas,
    long ConsumedQuotas,
    long RemainingQuotas);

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
    string Status,
    bool IsLotBound = false,
    int BoundLotCount = 0,
    IReadOnlyList<CampaignBoundLotDto>? BoundLots = null)
{
    public static CampaignDto FromEntity(
        Campaign entity,
        IReadOnlyList<CampaignBoundLotDto>? boundLots = null) => new(
        entity.Id,
        entity.Name,
        entity.StartDate,
        entity.EndDate,
        entity.TotalQuotas,
        entity.RemainingQuotas,
        entity.UnitPrice,
        entity.VestingMonths,
        entity.LockUpMonths,
        entity.Status.ToString(),
        IsLotBound: boundLots is { Count: > 0 },
        BoundLotCount: boundLots?.Count ?? 0,
        BoundLots: boundLots);
}

public sealed record CampaignsSummaryDto(
    IReadOnlyList<CampaignDto> Items,
    long AvailableInTreasury);
