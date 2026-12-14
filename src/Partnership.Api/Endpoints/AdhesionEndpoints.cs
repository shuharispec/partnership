using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Partnership.Application.Auth;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Queries.GetAdhesions;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Validation;

namespace Partnership.Api.Endpoints;

public sealed record RejectAdhesionRequest(string Reason);

public static class AdhesionEndpoints
{
    public static RouteGroupBuilder MapAdhesionEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/adhesions")
            .WithTags("Approvals");

        group.MapGet("/", GetAdhesionsAsync)
            .RequireAuthorization(AuthPolicies.AdminOnly)
            .WithName("GetAdhesions")
            .WithSummary("List adhesion requests for the Admin approval queue with optional filters")
            .Produces<AdhesionQueueSummaryDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/{id:guid}/approve", ApproveAdhesionAsync)
            .RequireAuthorization(AuthPolicies.AdminOnly)
            .WithName("ApproveAdhesion")
            .WithSummary("Approve a Pending adhesion request, debiting campaign balance and updating Cap Table")
            .Produces<AdhesionQueueItemDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{id:guid}/reject", RejectAdhesionAsync)
            .RequireAuthorization(AuthPolicies.AdminOnly)
            .WithName("RejectAdhesion")
            .WithSummary("Reject a Pending adhesion request with mandatory justification")
            .Produces<AdhesionQueueItemDto>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        return group;
    }

    public static async Task<Ok<AdhesionQueueSummaryDto>> GetAdhesionsAsync(
        [FromQuery] string? status,
        [FromQuery] Guid? campaignId,
        [FromQuery] string? search,
        IQueryHandler<GetAdhesionsQuery, AdhesionQueueSummaryDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetAdhesionsQuery(status, campaignId, search), cancellationToken);
        return TypedResults.Ok(result);
    }

    public static async Task<Results<Ok<AdhesionQueueItemDto>, NotFound>> ApproveAdhesionAsync(
        Guid id,
        ClaimsPrincipal user,
        ICommandHandler<ApproveAdhesionCommand, AdhesionQueueItemDto?> handler,
        CancellationToken cancellationToken)
    {
        var rawSub = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        Guid? actorUserId = Guid.TryParse(rawSub, out var parsed) ? parsed : null;
        var actorEmail = user.FindFirstValue(ClaimTypes.Email) ?? user.FindFirstValue("email");

        var approved = await handler.HandleAsync(
            new ApproveAdhesionCommand(id, actorUserId, actorEmail),
            cancellationToken);
        return approved is null ? TypedResults.NotFound() : TypedResults.Ok(approved);
    }

    public static async Task<Results<Ok<AdhesionQueueItemDto>, NotFound, ValidationProblem>> RejectAdhesionAsync(
        Guid id,
        RejectAdhesionRequest request,
        IValidator<RejectAdhesionCommand> validator,
        ICommandHandler<RejectAdhesionCommand, AdhesionQueueItemDto?> handler,
        CancellationToken cancellationToken)
    {
        var command = new RejectAdhesionCommand(id, request.Reason);
        var validation = await validator.ValidateAsync(command, cancellationToken);
        if (!validation.IsValid)
        {
            return TypedResults.ValidationProblem(validation.ToErrorDictionary());
        }

        var rejected = await handler.HandleAsync(command, cancellationToken);
        return rejected is null ? TypedResults.NotFound() : TypedResults.Ok(rejected);
    }
}
