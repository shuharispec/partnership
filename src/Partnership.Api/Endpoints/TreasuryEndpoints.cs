using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Partnership.Application.Auth;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Treasury;
using Partnership.Application.Treasury.Commands.RegisterTreasuryIntake;
using Partnership.Application.Treasury.Commands.TransferQuotaLot;
using Partnership.Application.Treasury.Commands.WriteOffTreasuryLot;
using Partnership.Application.Treasury.Queries.GetTreasuryLotById;
using Partnership.Application.Treasury.Queries.GetTreasuryLots;
using Partnership.Domain.Treasury;

namespace Partnership.Api.Endpoints;

public static class TreasuryEndpoints
{
    public sealed record RegisterTreasuryIntakeRequest(
        long TotalQuotas,
        decimal UnitAccountingValue,
        DateOnly AcquisitionDate,
        QuotaLotOrigin Origin,
        string? Notes);

    public sealed record WriteOffTreasuryLotRequest(
        long Quantity,
        string Reason);

    public sealed record TransferQuotaLotRequest(
        long Quantity,
        string TargetOwnerType,
        Guid? TargetPartnerId,
        string Reason);

    public static RouteGroupBuilder MapTreasuryEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/treasury/lots")
            .WithTags("Treasury")
            .RequireAuthorization(AuthPolicies.AdminOnly);

        group.MapGet("/", GetLotsAsync)
            .WithName("GetTreasuryLots")
            .WithSummary("Get Treasury KPI summary and quota lots with optional ownerType and status filters")
            .Produces<TreasuryLotsResponseDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/{id:guid}", GetLotByIdAsync)
            .WithName("GetTreasuryLotById")
            .WithSummary("Get quota lot details including parent and child lineage")
            .Produces<QuotaLotDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/intake", RegisterIntakeAsync)
            .WithName("RegisterTreasuryIntake")
            .WithSummary("Register a new Treasury quota intake (aporte)")
            .Produces<QuotaLotDto>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{id:guid}/write-off", WriteOffAsync)
            .WithName("WriteOffTreasuryLot")
            .WithSummary("Perform a partial or full Treasury quota write-off (baixa)")
            .Produces<QuotaLotDto>(StatusCodes.Status200OK)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{id:guid}/transfer", TransferAsync)
            .WithName("TransferQuotaLot")
            .WithSummary("Transfer a quota lot in full or split partially into a child lot")
            .Produces<LotTransferResultDto>(StatusCodes.Status200OK)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        return group;
    }

    public static async Task<Ok<TreasuryLotsResponseDto>> GetLotsAsync(
        QuotaLotOwnerType? ownerType,
        QuotaLotStatus? status,
        IQueryHandler<GetTreasuryLotsQuery, TreasuryLotsResponseDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetTreasuryLotsQuery(ownerType, status), cancellationToken);
        return TypedResults.Ok(result);
    }

    public static async Task<Results<Ok<QuotaLotDto>, NotFound>> GetLotByIdAsync(
        Guid id,
        IQueryHandler<GetTreasuryLotByIdQuery, QuotaLotDto?> handler,
        CancellationToken cancellationToken)
    {
        var lot = await handler.HandleAsync(new GetTreasuryLotByIdQuery(id), cancellationToken);
        return lot is null ? TypedResults.NotFound() : TypedResults.Ok(lot);
    }

    public static async Task<Created<QuotaLotDto>> RegisterIntakeAsync(
        RegisterTreasuryIntakeRequest request,
        ClaimsPrincipal user,
        ICommandHandler<RegisterTreasuryIntakeCommand, QuotaLotDto> handler,
        CancellationToken cancellationToken)
    {
        var (actorUserId, actorEmail) = ExtractActor(user);
        var created = await handler.HandleAsync(
            new RegisterTreasuryIntakeCommand(
                request.TotalQuotas,
                request.UnitAccountingValue,
                request.AcquisitionDate,
                request.Origin,
                request.Notes,
                actorUserId,
                actorEmail),
            cancellationToken);

        return TypedResults.Created($"/api/v1/treasury/lots/{created.Id}", created);
    }

    public static async Task<Ok<QuotaLotDto>> WriteOffAsync(
        Guid id,
        WriteOffTreasuryLotRequest request,
        ClaimsPrincipal user,
        ICommandHandler<WriteOffTreasuryLotCommand, QuotaLotDto> handler,
        CancellationToken cancellationToken)
    {
        var (actorUserId, actorEmail) = ExtractActor(user);
        var updated = await handler.HandleAsync(
            new WriteOffTreasuryLotCommand(id, request.Quantity, request.Reason, actorUserId, actorEmail),
            cancellationToken);

        return TypedResults.Ok(updated);
    }

    public static async Task<Ok<LotTransferResultDto>> TransferAsync(
        Guid id,
        TransferQuotaLotRequest request,
        ClaimsPrincipal user,
        ICommandHandler<TransferQuotaLotCommand, LotTransferResultDto> handler,
        CancellationToken cancellationToken)
    {
        var (actorUserId, actorEmail) = ExtractActor(user);
        var result = await handler.HandleAsync(
            new TransferQuotaLotCommand(
                id,
                request.Quantity,
                request.TargetOwnerType,
                request.TargetPartnerId,
                request.Reason,
                actorUserId,
                actorEmail),
            cancellationToken);

        return TypedResults.Ok(result);
    }

    private static (Guid? UserId, string? Email) ExtractActor(ClaimsPrincipal user)
    {
        var rawSub = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        Guid? userId = Guid.TryParse(rawSub, out var parsed) ? parsed : null;
        var email = user.FindFirstValue(ClaimTypes.Email) ?? user.FindFirstValue("email");
        return (userId, email);
    }
}
