using FluentValidation;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Partnership.Application.Auth;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Queries.GetCampaigns;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Validation;

namespace Partnership.Api.Endpoints;

public sealed record UpsertCampaignRequest(
    string Name,
    DateOnly StartDate,
    DateOnly EndDate,
    long TotalQuotas,
    decimal UnitPrice,
    int VestingMonths,
    int LockUpMonths);

public static class CampaignEndpoints
{
    public static RouteGroupBuilder MapCampaignEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/campaigns")
            .WithTags("Campaigns");

        group.MapGet("/", GetCampaignsAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("GetCampaigns")
            .WithSummary("List campaigns with optional search and status filter plus available treasury quotas")
            .Produces<CampaignsSummaryDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/", CreateCampaignAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("CreateCampaign")
            .WithSummary("Create a new Draft campaign")
            .Produces<CampaignDto>(StatusCodes.Status201Created)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapPut("/{id:guid}", UpdateCampaignAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("UpdateCampaign")
            .WithSummary("Update a Draft campaign")
            .Produces<CampaignDto>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{id:guid}/publish", PublishCampaignAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("PublishCampaign")
            .WithSummary("Publish a Draft campaign to Active")
            .Produces<CampaignDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/{id:guid}/close", CloseCampaignAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("CloseCampaign")
            .WithSummary("Close an Active campaign")
            .Produces<CampaignDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        return group;
    }

    public static async Task<Ok<CampaignsSummaryDto>> GetCampaignsAsync(
        [FromQuery] string? search,
        [FromQuery] string? status,
        IQueryHandler<GetCampaignsQuery, CampaignsSummaryDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetCampaignsQuery(search, status), cancellationToken);
        return TypedResults.Ok(result);
    }

    public static async Task<Results<Created<CampaignDto>, ValidationProblem>> CreateCampaignAsync(
        UpsertCampaignRequest request,
        IValidator<CreateCampaignCommand> validator,
        ICommandHandler<CreateCampaignCommand, CampaignDto> handler,
        CancellationToken cancellationToken)
    {
        var command = new CreateCampaignCommand(
            request.Name,
            request.StartDate,
            request.EndDate,
            request.TotalQuotas,
            request.UnitPrice,
            request.VestingMonths,
            request.LockUpMonths);

        var validation = await validator.ValidateAsync(command, cancellationToken);
        if (!validation.IsValid)
        {
            return TypedResults.ValidationProblem(validation.ToErrorDictionary());
        }

        var created = await handler.HandleAsync(command, cancellationToken);
        return TypedResults.Created($"/api/v1/campaigns/{created.Id}", created);
    }

    public static async Task<Results<Ok<CampaignDto>, NotFound, ValidationProblem>> UpdateCampaignAsync(
        Guid id,
        UpsertCampaignRequest request,
        IValidator<UpdateCampaignCommand> validator,
        ICommandHandler<UpdateCampaignCommand, CampaignDto?> handler,
        CancellationToken cancellationToken)
    {
        var command = new UpdateCampaignCommand(
            id,
            request.Name,
            request.StartDate,
            request.EndDate,
            request.TotalQuotas,
            request.UnitPrice,
            request.VestingMonths,
            request.LockUpMonths);

        var validation = await validator.ValidateAsync(command, cancellationToken);
        if (!validation.IsValid)
        {
            return TypedResults.ValidationProblem(validation.ToErrorDictionary());
        }

        var updated = await handler.HandleAsync(command, cancellationToken);
        return updated is null ? TypedResults.NotFound() : TypedResults.Ok(updated);
    }

    public static async Task<Results<Ok<CampaignDto>, NotFound>> PublishCampaignAsync(
        Guid id,
        ICommandHandler<PublishCampaignCommand, CampaignDto?> handler,
        CancellationToken cancellationToken)
    {
        var published = await handler.HandleAsync(new PublishCampaignCommand(id), cancellationToken);
        return published is null ? TypedResults.NotFound() : TypedResults.Ok(published);
    }

    public static async Task<Results<Ok<CampaignDto>, NotFound>> CloseCampaignAsync(
        Guid id,
        ICommandHandler<CloseCampaignCommand, CampaignDto?> handler,
        CancellationToken cancellationToken)
    {
        var closed = await handler.HandleAsync(new CloseCampaignCommand(id), cancellationToken);
        return closed is null ? TypedResults.NotFound() : TypedResults.Ok(closed);
    }
}
