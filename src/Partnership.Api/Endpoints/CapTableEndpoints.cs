using Microsoft.AspNetCore.Http.HttpResults;
using Partnership.Application.Auth;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Queries.GetCapTableSummary;
using Partnership.Application.Common.CQRS;

namespace Partnership.Api.Endpoints;

public static class CapTableEndpoints
{
    public static RouteGroupBuilder MapCapTableEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/cap-table")
            .WithTags("CapTable");

        group.MapGet("/", GetSummaryAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("GetCapTableSummary")
            .WithSummary("Get Cap Table equity summary and shareholder distribution")
            .Produces<CapTableSummaryDto>(StatusCodes.Status200OK)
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
}
