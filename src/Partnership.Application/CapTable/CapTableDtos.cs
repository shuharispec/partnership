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

public sealed record CapTableLedgerEntryDto(
    Guid Id,
    long SequenceNumber,
    string EventType,
    DateTimeOffset OccurredAt,
    DateOnly? EffectiveDate,
    Guid? ActorUserId,
    string ActorDisplayName,
    Guid? SourceLotId,
    Guid? TargetLotId,
    Guid? PartnerId,
    string? PartnerName,
    long Quantity,
    decimal? UnitValue,
    string ReferenceType,
    Guid? ReferenceId,
    string? Notes,
    long TotalAuthorizedBefore,
    long InTreasuryBefore,
    long DistributedBefore,
    long TotalAuthorizedAfter,
    long InTreasuryAfter,
    long DistributedAfter);

public sealed record CapTableEvolutionPointDto(
    DateOnly Date,
    long TotalAuthorized,
    long InTreasury,
    long Distributed,
    int EventCount);

public sealed record CapTableEvolutionDto(
    string Range,
    DateOnly FromDate,
    DateOnly ToDate,
    IReadOnlyList<CapTableEvolutionPointDto> Points);

public sealed record CapTableLedgerExportResult(
    string CsvContent,
    string FileName,
    bool IsTruncated,
    int ExportedCount);
