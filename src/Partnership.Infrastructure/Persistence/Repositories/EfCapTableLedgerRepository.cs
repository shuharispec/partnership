using Microsoft.EntityFrameworkCore;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.Models;
using Partnership.Domain.CapTable;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class EfCapTableLedgerRepository(PartnershipDbContext dbContext) : ICapTableLedgerRepository
{
    public Task AddAsync(CapTableLedgerEntry entry, CancellationToken cancellationToken = default)
        => dbContext.CapTableLedgerEntries.AddAsync(entry, cancellationToken).AsTask();

    public Task<long> GetCurrentDistributedQuotasAsync(CancellationToken cancellationToken = default)
        => dbContext.CapTableEntries
            .AsNoTracking()
            .SumAsync(e => (long?)e.Quotas, cancellationToken)
            .ContinueWith(t => t.Result ?? 0L, cancellationToken);

    public async Task<long> GetCurrentTotalAuthorizedAsync(CancellationToken cancellationToken = default)
    {
        var equity = await dbContext.CompanyEquities
            .AsNoTracking()
            .OrderByDescending(e => e.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        return equity?.TotalAuthorized ?? 0L;
    }

    public async Task<string> ResolveActorDisplayNameAsync(
        Guid? actorUserId,
        string? fallbackEmail,
        CancellationToken cancellationToken = default)
    {
        if (actorUserId.HasValue && actorUserId.Value != Guid.Empty)
        {
            var resolved = await (
                from user in dbContext.Users.AsNoTracking()
                where user.Id == actorUserId.Value
                join person in dbContext.People.AsNoTracking() on user.PersonId equals person.Id into personGroup
                from person in personGroup.DefaultIfEmpty()
                select new
                {
                    PersonName = person != null ? person.Name : null,
                    user.FullName,
                    user.Email
                }).FirstOrDefaultAsync(cancellationToken);

            if (resolved is not null)
            {
                if (!string.IsNullOrWhiteSpace(resolved.PersonName))
                {
                    return resolved.PersonName.Trim();
                }

                if (!string.IsNullOrWhiteSpace(resolved.FullName))
                {
                    return resolved.FullName.Trim();
                }

                if (!string.IsNullOrWhiteSpace(resolved.Email))
                {
                    return resolved.Email.Trim();
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(fallbackEmail))
        {
            return fallbackEmail.Trim();
        }

        return "System";
    }

    public async Task<PagedResult<CapTableLedgerEntryDto>> GetLedgerAsync(
        CapTableLedgerFilter filter,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = BuildFilteredQuery(filter);

        var totalCount = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(x => x.Entry.OccurredAt)
            .ThenByDescending(x => x.Entry.SequenceNumber)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = rows.Select(x => MapToDto(x.Entry, x.PartnerName)).ToList();

        return PagedResult<CapTableLedgerEntryDto>.Create(items, page, pageSize, totalCount);
    }

    public async Task<(IReadOnlyList<CapTableLedgerEntryDto> Rows, bool IsTruncated)> GetLedgerForExportAsync(
        CapTableLedgerFilter filter,
        int maxRows,
        CancellationToken cancellationToken = default)
    {
        var query = BuildFilteredQuery(filter);

        var fetched = await query
            .OrderByDescending(x => x.Entry.OccurredAt)
            .ThenByDescending(x => x.Entry.SequenceNumber)
            .Take(maxRows + 1)
            .ToListAsync(cancellationToken);

        var isTruncated = fetched.Count > maxRows;
        var rows = fetched
            .Take(maxRows)
            .Select(x => MapToDto(x.Entry, x.PartnerName))
            .ToList();

        return (rows, isTruncated);
    }

    public async Task<IReadOnlyList<CapTableLedgerEntry>> GetEvolutionEntriesAsync(
        DateTimeOffset? windowStartUtc,
        DateTimeOffset windowEndExclusiveUtc,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.CapTableLedgerEntries
            .AsNoTracking()
            .Where(e => e.OccurredAt < windowEndExclusiveUtc);

        if (windowStartUtc.HasValue)
        {
            query = query.Where(e => e.OccurredAt >= windowStartUtc.Value);
        }

        return await query
            .OrderBy(e => e.OccurredAt)
            .ThenBy(e => e.SequenceNumber)
            .ToListAsync(cancellationToken);
    }

    public Task<CapTableLedgerEntry?> GetLatestBeforeAsync(
        DateTimeOffset windowStartUtc,
        CancellationToken cancellationToken = default)
        => dbContext.CapTableLedgerEntries
            .AsNoTracking()
            .Where(e => e.OccurredAt < windowStartUtc)
            .OrderByDescending(e => e.OccurredAt)
            .ThenByDescending(e => e.SequenceNumber)
            .FirstOrDefaultAsync(cancellationToken);

    private IQueryable<JoinedLedgerRow> BuildFilteredQuery(CapTableLedgerFilter filter)
    {
        var query =
            from entry in dbContext.CapTableLedgerEntries.AsNoTracking()
            join partner in dbContext.Partners.AsNoTracking() on entry.PartnerId equals partner.Id into partnerGroup
            from partner in partnerGroup.DefaultIfEmpty()
            join user in dbContext.Users.AsNoTracking() on partner.UserId equals user.Id into userGroup
            from user in userGroup.DefaultIfEmpty()
            join person in dbContext.People.AsNoTracking() on user.PersonId equals person.Id into personGroup
            from person in personGroup.DefaultIfEmpty()
            select new JoinedLedgerRow
            {
                Entry = entry,
                PartnerName = person != null ? person.Name : null
            };

        if (filter.EventType.HasValue)
        {
            var eventType = filter.EventType.Value;
            query = query.Where(x => x.Entry.EventType == eventType);
        }

        if (filter.PartnerId.HasValue && filter.PartnerId.Value != Guid.Empty)
        {
            var partnerId = filter.PartnerId.Value;
            query = query.Where(x => x.Entry.PartnerId == partnerId);
        }

        if (filter.From.HasValue)
        {
            var fromUtc = new DateTimeOffset(filter.From.Value.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);
            query = query.Where(x => x.Entry.OccurredAt >= fromUtc);
        }

        if (filter.To.HasValue)
        {
            var toExclusiveUtc = new DateTimeOffset(filter.To.Value.AddDays(1).ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);
            query = query.Where(x => x.Entry.OccurredAt < toExclusiveUtc);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = $"%{filter.Search.Trim()}%";
            query = query.Where(x =>
                (x.PartnerName != null && EF.Functions.ILike(x.PartnerName, pattern)) ||
                EF.Functions.ILike(x.Entry.ActorDisplayName, pattern) ||
                EF.Functions.ILike(x.Entry.ReferenceType, pattern) ||
                (x.Entry.Notes != null && EF.Functions.ILike(x.Entry.Notes, pattern)));
        }

        return query;
    }

    private sealed class JoinedLedgerRow
    {
        public required CapTableLedgerEntry Entry { get; init; }
        public string? PartnerName { get; init; }
    }

    private static CapTableLedgerEntryDto MapToDto(CapTableLedgerEntry e, string? partnerName) => new(
        e.Id,
        e.SequenceNumber,
        e.EventType.ToString(),
        e.OccurredAt,
        e.EffectiveDate,
        e.ActorUserId,
        e.ActorDisplayName,
        e.SourceLotId,
        e.TargetLotId,
        e.PartnerId,
        partnerName,
        e.Quantity,
        e.UnitValue,
        e.ReferenceType,
        e.ReferenceId,
        e.Notes,
        e.TotalAuthorizedBefore,
        e.InTreasuryBefore,
        e.DistributedBefore,
        e.TotalAuthorizedAfter,
        e.InTreasuryAfter,
        e.DistributedAfter);
}
