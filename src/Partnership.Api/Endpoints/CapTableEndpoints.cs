using System.Text;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Partnership.Application.Auth;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Queries.ExportCapTableLedger;
using Partnership.Application.CapTable.Queries.GetCapTableEvolution;
using Partnership.Application.CapTable.Queries.GetCapTableLedger;
using Partnership.Application.CapTable.Queries.GetCapTableSummary;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;

namespace Partnership.Api.Endpoints;

public static class CapTableEndpoints
{
    public static RouteGroupBuilder MapCapTableEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/cap-table")
            .WithTags("CapTable")
            .RequireAuthorization(AuthPolicies.PartnerOrAdmin);

        group.MapGet("/", GetSummaryAsync)
            .WithName("GetCapTableSummary")
            .WithSummary("Get Cap Table equity summary and shareholder distribution")
            .Produces<CapTableSummaryDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/ledger", GetLedgerAsync)
            .WithName("GetCapTableLedger")
            .WithSummary("Get paginated, filtered Cap Table movement ledger ordered newest-first")
            .Produces<PagedResult<CapTableLedgerEntryDto>>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/ledger/export", ExportLedgerAsync)
            .WithName("ExportCapTableLedger")
            .WithSummary("Export matching filtered Cap Table movement ledger rows (up to 1,000) as RFC 4180 UTF-8 BOM CSV")
            .Produces(StatusCodes.Status200OK, contentType: "text/csv")
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/evolution", GetEvolutionAsync)
            .WithName("GetCapTableEvolution")
            .WithSummary("Get daily end-of-day Cap Table equity evolution snapshots for the selected window")
            .Produces<CapTableEvolutionDto>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        return group;
    }

    public static async Task<Ok<CapTableSummaryDto>> GetSummaryAsync(
        IQueryHandler<GetCapTableSummaryQuery, CapTableSummaryDto> handler,
        CancellationToken cancellationToken)
    {
        var summary = await handler.HandleAsync(new GetCapTableSummaryQuery(), cancellationToken);
        return TypedResults.Ok(summary);
    }

    public static async Task<Ok<PagedResult<CapTableLedgerEntryDto>>> GetLedgerAsync(
        [FromQuery] string? eventType,
        [FromQuery] Guid? partnerId,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        IQueryHandler<GetCapTableLedgerQuery, PagedResult<CapTableLedgerEntryDto>> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(
            new GetCapTableLedgerQuery(
                eventType,
                partnerId,
                from,
                to,
                search,
                page ?? 1,
                pageSize ?? 20),
            cancellationToken);

        return TypedResults.Ok(result);
    }

    public static async Task<IResult> ExportLedgerAsync(
        HttpResponse response,
        [FromQuery] string? eventType,
        [FromQuery] Guid? partnerId,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] string? search,
        IQueryHandler<ExportCapTableLedgerQuery, CapTableLedgerExportResult> handler,
        CancellationToken cancellationToken)
    {
        var export = await handler.HandleAsync(
            new ExportCapTableLedgerQuery(eventType, partnerId, from, to, search),
            cancellationToken);

        response.Headers["X-Export-Truncated"] = export.IsTruncated ? "true" : "false";
        var utf8Bom = Encoding.UTF8.GetPreamble();
        var bodyBytes = Encoding.UTF8.GetBytes(export.CsvContent);
        var payload = new byte[utf8Bom.Length + bodyBytes.Length];
        Buffer.BlockCopy(utf8Bom, 0, payload, 0, utf8Bom.Length);
        Buffer.BlockCopy(bodyBytes, 0, payload, utf8Bom.Length, bodyBytes.Length);

        return Results.File(payload, "text/csv; charset=utf-8", export.FileName);
    }

    public static async Task<Ok<CapTableEvolutionDto>> GetEvolutionAsync(
        [FromQuery] string? range,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        IQueryHandler<GetCapTableEvolutionQuery, CapTableEvolutionDto> handler,
        CancellationToken cancellationToken)
    {
        var evolution = await handler.HandleAsync(
            new GetCapTableEvolutionQuery(range ?? "90d", from, to),
            cancellationToken);

        return TypedResults.Ok(evolution);
    }
}
