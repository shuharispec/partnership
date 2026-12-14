using System.Globalization;
using System.Text;
using FluentValidation;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.CapTable.Queries.GetCapTableLedger;
using Partnership.Application.Common.CQRS;

namespace Partnership.Application.CapTable.Queries.ExportCapTableLedger;

public sealed record ExportCapTableLedgerQuery(
    string? EventType = null,
    Guid? PartnerId = null,
    DateOnly? From = null,
    DateOnly? To = null,
    string? Search = null);

public sealed class ExportCapTableLedgerQueryValidator : AbstractValidator<ExportCapTableLedgerQuery>
{
    public ExportCapTableLedgerQueryValidator()
    {
        RuleFor(x => x.EventType)
            .Must(GetCapTableLedgerQueryValidator.IsValidOptionalEventType)
            .WithErrorCode("ledger.event_type_invalid")
            .WithMessage("Invalid eventType. Allowed values: Intake, WriteOff, AdhesionAllocation, Transfer, Split.");

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithName("From")
            .WithErrorCode("ledger.date_range_invalid")
            .WithMessage("'from' date cannot be later than 'to' date.");
    }
}

public sealed class ExportCapTableLedgerQueryHandler(
    ICapTableLedgerRepository ledgerRepository,
    IValidator<ExportCapTableLedgerQuery> validator,
    TimeProvider timeProvider)
    : IQueryHandler<ExportCapTableLedgerQuery, CapTableLedgerExportResult>
{
    public const int MaxExportRows = 1000;

    public async Task<CapTableLedgerExportResult> HandleAsync(
        ExportCapTableLedgerQuery query,
        CancellationToken cancellationToken = default)
    {
        await validator.ValidateAndThrowAsync(query, cancellationToken);

        var filter = new CapTableLedgerFilter(
            GetCapTableLedgerQueryValidator.ParseEventType(query.EventType),
            query.PartnerId,
            query.From,
            query.To,
            query.Search);

        var (rows, isTruncated) = await ledgerRepository.GetLedgerForExportAsync(
            filter,
            MaxExportRows,
            cancellationToken);

        var csv = BuildCsv(rows);
        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var fileName = $"cap-table-ledger-{today:yyyy-MM-dd}.csv";

        return new CapTableLedgerExportResult(csv, fileName, isTruncated, rows.Count);
    }

    public static string BuildCsv(IReadOnlyList<CapTableLedgerEntryDto> rows)
    {
        var sb = new StringBuilder();
        sb.Append("Sequence,OccurredAtUtc,EffectiveDate,EventType,Partner,Actor,Quantity,UnitValue,TotalAuthorizedAfter,InTreasuryAfter,DistributedAfter,ReferenceType,ReferenceId,Notes\r\n");

        foreach (var row in rows)
        {
            var cells = new[]
            {
                row.SequenceNumber.ToString(CultureInfo.InvariantCulture),
                row.OccurredAt.UtcDateTime.ToString("O", CultureInfo.InvariantCulture),
                row.EffectiveDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? string.Empty,
                row.EventType,
                row.PartnerName ?? string.Empty,
                row.ActorDisplayName,
                row.Quantity.ToString(CultureInfo.InvariantCulture),
                row.UnitValue?.ToString("0.####", CultureInfo.InvariantCulture) ?? string.Empty,
                row.TotalAuthorizedAfter.ToString(CultureInfo.InvariantCulture),
                row.InTreasuryAfter.ToString(CultureInfo.InvariantCulture),
                row.DistributedAfter.ToString(CultureInfo.InvariantCulture),
                row.ReferenceType,
                row.ReferenceId?.ToString() ?? string.Empty,
                row.Notes ?? string.Empty
            };

            for (var i = 0; i < cells.Length; i++)
            {
                if (i > 0) sb.Append(',');
                sb.Append(EscapeCsvCell(cells[i]));
            }
            sb.Append("\r\n");
        }

        return sb.ToString();
    }

    public static string EscapeCsvCell(string? value)
    {
        var str = value ?? string.Empty;
        if (str.Length > 0 && str[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
        {
            str = $"'{str}";
        }

        if (str.IndexOfAny([',', '"', '\r', '\n']) >= 0)
        {
            return $"\"{str.Replace("\"", "\"\"")}\"";
        }

        return str;
    }
}
