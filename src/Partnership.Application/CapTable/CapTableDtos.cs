namespace Partnership.Application.CapTable;

public sealed record CapTableEntryDto(
    Guid PartnerId,
    string PartnerName,
    string PartnerType,
    long Quotas,
    decimal Percentage,
    string Status);

public sealed record CapTableSummaryDto(
    long TotalAuthorized,
    long InTreasury,
    long Distributed,
    IReadOnlyList<CapTableEntryDto> Entries);
