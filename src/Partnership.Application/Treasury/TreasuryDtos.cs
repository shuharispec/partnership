namespace Partnership.Application.Treasury;

public sealed record QuotaLotDto(
    Guid Id,
    string OwnerType,
    Guid? PartnerId,
    string? PartnerName,
    long TotalQuotas,
    long AvailableQuotas,
    long LockedQuotas,
    long InNegotiationQuotas,
    decimal UnitAccountingValue,
    DateOnly AcquisitionDate,
    string Origin,
    string Status,
    string? Notes,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record TreasurySummaryDto(
    long TotalAuthorized,
    long InTreasury,
    long Distributed,
    long Reserved,
    long UnreservedTreasury);

public sealed record TreasuryLotsResponseDto(
    TreasurySummaryDto Summary,
    IReadOnlyList<QuotaLotDto> Lots);
