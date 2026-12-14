using Partnership.Application.Common.Models;
using Partnership.Domain.CapTable;

namespace Partnership.Application.CapTable.Ports;

public sealed record CapTableLedgerFilter(
    CapTableLedgerEventType? EventType,
    Guid? PartnerId,
    DateOnly? From,
    DateOnly? To,
    string? Search);

public interface ICapTableLedgerRepository
{
    Task AddAsync(CapTableLedgerEntry entry, CancellationToken cancellationToken = default);

    Task<long> GetCurrentDistributedQuotasAsync(CancellationToken cancellationToken = default);

    Task<long> GetCurrentTotalAuthorizedAsync(CancellationToken cancellationToken = default);

    Task<string> ResolveActorDisplayNameAsync(
        Guid? actorUserId,
        string? fallbackEmail,
        CancellationToken cancellationToken = default);

    Task<PagedResult<CapTableLedgerEntryDto>> GetLedgerAsync(
        CapTableLedgerFilter filter,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<CapTableLedgerEntryDto> Rows, bool IsTruncated)> GetLedgerForExportAsync(
        CapTableLedgerFilter filter,
        int maxRows,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<CapTableLedgerEntry>> GetEvolutionEntriesAsync(
        DateTimeOffset? windowStartUtc,
        DateTimeOffset windowEndExclusiveUtc,
        CancellationToken cancellationToken = default);

    Task<CapTableLedgerEntry?> GetLatestBeforeAsync(
        DateTimeOffset windowStartUtc,
        CancellationToken cancellationToken = default);
}
