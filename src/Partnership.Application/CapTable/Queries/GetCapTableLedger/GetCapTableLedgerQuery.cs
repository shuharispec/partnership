using FluentValidation;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;
using Partnership.Domain.CapTable;

namespace Partnership.Application.CapTable.Queries.GetCapTableLedger;

public sealed record GetCapTableLedgerQuery(
    string? EventType = null,
    Guid? PartnerId = null,
    DateOnly? From = null,
    DateOnly? To = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20);

public sealed class GetCapTableLedgerQueryValidator : AbstractValidator<GetCapTableLedgerQuery>
{
    public GetCapTableLedgerQueryValidator()
    {
        RuleFor(x => x.Page)
            .GreaterThanOrEqualTo(1)
            .WithErrorCode("ledger.page_invalid")
            .WithMessage("Page must be greater than or equal to 1.");

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, 100)
            .WithErrorCode("ledger.page_size_invalid")
            .WithMessage("PageSize must be between 1 and 100.");

        RuleFor(x => x.EventType)
            .Must(IsValidOptionalEventType)
            .WithErrorCode("ledger.event_type_invalid")
            .WithMessage("Invalid eventType. Allowed values: Intake, WriteOff, AdhesionAllocation, Transfer, Split.");

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithName("From")
            .WithErrorCode("ledger.date_range_invalid")
            .WithMessage("'from' date cannot be later than 'to' date.");
    }

    internal static bool IsValidOptionalEventType(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw) || string.Equals(raw.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return Enum.TryParse<CapTableLedgerEventType>(raw.Trim(), ignoreCase: true, out var parsed)
            && Enum.IsDefined(parsed);
    }

    internal static CapTableLedgerEventType? ParseEventType(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw) || string.Equals(raw.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return Enum.TryParse<CapTableLedgerEventType>(raw.Trim(), ignoreCase: true, out var parsed)
            && Enum.IsDefined(parsed)
            ? parsed
            : null;
    }
}

public sealed class GetCapTableLedgerQueryHandler(
    ICapTableLedgerRepository ledgerRepository,
    IValidator<GetCapTableLedgerQuery> validator)
    : IQueryHandler<GetCapTableLedgerQuery, PagedResult<CapTableLedgerEntryDto>>
{
    public async Task<PagedResult<CapTableLedgerEntryDto>> HandleAsync(
        GetCapTableLedgerQuery query,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(query, cancellationToken);

        var filter = new CapTableLedgerFilter(
            GetCapTableLedgerQueryValidator.ParseEventType(query.EventType),
            query.PartnerId,
            query.From,
            query.To,
            query.Search);

        return await ledgerRepository.GetLedgerAsync(filter, query.Page, query.PageSize, cancellationToken);
    }
}
