using FluentValidation;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;

namespace Partnership.Application.CapTable.Queries.GetCapTableEvolution;

public sealed record GetCapTableEvolutionQuery(
    string? Range = "90d",
    DateOnly? From = null,
    DateOnly? To = null);

public sealed class GetCapTableEvolutionQueryValidator : AbstractValidator<GetCapTableEvolutionQuery>
{
    private static readonly HashSet<string> AllowedRanges = new(StringComparer.OrdinalIgnoreCase)
    {
        "30d",
        "90d",
        "12m",
        "all"
    };

    public GetCapTableEvolutionQueryValidator()
    {
        RuleFor(x => x.Range)
            .Must(r => string.IsNullOrWhiteSpace(r) || AllowedRanges.Contains(r.Trim()))
            .WithErrorCode("captable.range_invalid")
            .WithMessage("Invalid range. Allowed values: 30d, 90d, 12m, all.");

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithName("From")
            .WithErrorCode("captable.date_range_invalid")
            .WithMessage("'from' date cannot be later than 'to' date.");
    }
}

public sealed class GetCapTableEvolutionQueryHandler(
    ICapTableLedgerRepository ledgerRepository,
    IValidator<GetCapTableEvolutionQuery> validator,
    TimeProvider timeProvider)
    : IQueryHandler<GetCapTableEvolutionQuery, CapTableEvolutionDto>
{
    public async Task<CapTableEvolutionDto> HandleAsync(
        GetCapTableEvolutionQuery query,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(query, cancellationToken);

        var normalizedRange = string.IsNullOrWhiteSpace(query.Range)
            ? "90d"
            : query.Range.Trim().ToLowerInvariant();

        var todayUtc = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var windowEnd = query.To ?? todayUtc;

        DateOnly? explicitStart = query.From;
        if (!explicitStart.HasValue)
        {
            explicitStart = normalizedRange switch
            {
                "30d" => windowEnd.AddDays(-30),
                "90d" => windowEnd.AddDays(-90),
                "12m" => windowEnd.AddDays(-365),
                "all" => null,
                _ => windowEnd.AddDays(-90)
            };
        }

        DateTimeOffset? windowStartUtc = explicitStart.HasValue
            ? new DateTimeOffset(explicitStart.Value.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero)
            : null;
        var windowEndExclusiveUtc = new DateTimeOffset(
            windowEnd.AddDays(1).ToDateTime(TimeOnly.MinValue),
            TimeSpan.Zero);

        var inWindowEntries = await ledgerRepository.GetEvolutionEntriesAsync(
            windowStartUtc,
            windowEndExclusiveUtc,
            cancellationToken);

        var points = new List<CapTableEvolutionPointDto>();

        if (windowStartUtc.HasValue && explicitStart.HasValue)
        {
            var prior = await ledgerRepository.GetLatestBeforeAsync(windowStartUtc.Value, cancellationToken);
            if (prior is not null)
            {
                points.Add(new CapTableEvolutionPointDto(
                    explicitStart.Value,
                    prior.TotalAuthorizedAfter,
                    prior.InTreasuryAfter,
                    prior.DistributedAfter,
                    EventCount: 0));
            }
        }

        var groupedByDay = inWindowEntries
            .GroupBy(e => DateOnly.FromDateTime(e.OccurredAt.UtcDateTime))
            .OrderBy(g => g.Key);

        foreach (var dayGroup in groupedByDay)
        {
            var lastOfDay = dayGroup
                .OrderBy(e => e.OccurredAt)
                .ThenBy(e => e.SequenceNumber)
                .Last();

            if (points.Count > 0 && points[^1].Date == dayGroup.Key)
            {
                points.RemoveAt(points.Count - 1);
            }

            points.Add(new CapTableEvolutionPointDto(
                dayGroup.Key,
                lastOfDay.TotalAuthorizedAfter,
                lastOfDay.InTreasuryAfter,
                lastOfDay.DistributedAfter,
                EventCount: dayGroup.Count()));
        }

        if (points.Count > 0 && points[^1].Date < windowEnd)
        {
            var latest = points[^1];
            points.Add(new CapTableEvolutionPointDto(
                windowEnd,
                latest.TotalAuthorized,
                latest.InTreasury,
                latest.Distributed,
                EventCount: 0));
        }

        var fromDate = explicitStart ?? (points.Count > 0 ? points[0].Date : windowEnd);
        return new CapTableEvolutionDto(normalizedRange, fromDate, windowEnd, points);
    }
}
