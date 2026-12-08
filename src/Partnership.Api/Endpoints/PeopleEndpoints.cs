using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Partnership.Application.Auth;
using Partnership.Application.Common.CQRS;
using Partnership.Application.People;
using Partnership.Application.People.Commands.PromoteToAdmin;
using Partnership.Application.People.Queries.GetPeople;

namespace Partnership.Api.Endpoints;

public static class PeopleEndpoints
{
    public static RouteGroupBuilder MapPeopleEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/people")
            .WithTags("People");

        group.MapGet("/", GetPeopleAsync)
            .RequireAuthorization(AuthPolicies.AdminOnly)
            .WithName("GetPeople")
            .WithSummary("List registered people with their roles and partner promotion status (Admin only)")
            .Produces<IReadOnlyList<PersonSummaryDto>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/{id:guid}/promote-admin", PromoteToAdminAsync)
            .RequireAuthorization(AuthPolicies.AdminOnly)
            .WithName("PromotePersonToAdmin")
            .WithSummary("Grant the Admin role to a registered person (Admin only)")
            .Produces<PersonSummaryDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return group;
    }

    public static async Task<Ok<IReadOnlyList<PersonSummaryDto>>> GetPeopleAsync(
        [FromQuery] bool? promoted,
        IQueryHandler<GetPeopleQuery, IReadOnlyList<PersonSummaryDto>> handler,
        CancellationToken cancellationToken)
    {
        var people = await handler.HandleAsync(new GetPeopleQuery(promoted), cancellationToken);
        return TypedResults.Ok(people);
    }

    public static async Task<Results<Ok<PersonSummaryDto>, ProblemHttpResult>> PromoteToAdminAsync(
        Guid id,
        ICommandHandler<PromoteToAdminCommand, PersonSummaryDto?> handler,
        CancellationToken cancellationToken)
    {
        var promoted = await handler.HandleAsync(new PromoteToAdminCommand(id), cancellationToken);
        if (promoted is null)
        {
            return TypedResults.Problem(
                title: "Not Found",
                detail: $"Registered person '{id}' was not found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        return TypedResults.Ok(promoted);
    }
}
