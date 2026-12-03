using FluentValidation;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Partnership.Api.Contracts;
using Partnership.Application.Auth;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;
using Partnership.Application.Common.Validation;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Commands.CreatePartner;
using Partnership.Application.Partners.Commands.DeletePartner;
using Partnership.Application.Partners.Commands.UpdatePartner;
using Partnership.Application.Partners.Queries.GetPartnerById;
using Partnership.Application.Partners.Queries.GetPartners;

namespace Partnership.Api.Endpoints;

public static class PartnerEndpoints
{
    public static RouteGroupBuilder MapPartnerEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/partners")
            .WithTags("Partners");

        group.MapPost("/", CreatePartnerAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("CreatePartner")
            .WithSummary("Register a new partner")
            .Produces<PartnerResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/", GetPartnersAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("GetPartners")
            .WithSummary("List partners with optional filtering and pagination")
            .Produces<PagedResponse<PartnerResponse>>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/{id:guid}", GetPartnerByIdAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("GetPartnerById")
            .WithSummary("Get an active partner by ID")
            .Produces<PartnerResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/{id:guid}", UpdatePartnerAsync)
            .RequireAuthorization(AuthPolicies.PartnerReadWrite)
            .WithName("UpdatePartner")
            .WithSummary("Update an existing partner")
            .Produces<PartnerResponse>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        group.MapDelete("/{id:guid}", DeletePartnerAsync)
            .RequireAuthorization(AuthPolicies.PartnerAdmin)
            .WithName("DeletePartner")
            .WithSummary("Soft-delete an active partner (Admin only)")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return group;
    }

    internal static async Task<Results<Created<PartnerResponse>, ValidationProblem>> CreatePartnerAsync(
        CreatePartnerRequest request,
        IValidator<CreatePartnerCommand> validator,
        ICommandHandler<CreatePartnerCommand, PartnerDto> handler,
        CancellationToken cancellationToken)
    {
        var command = new CreatePartnerCommand(
            request.Name,
            request.TaxId,
            request.Email,
            request.Tier,
            request.Status);

        var validationResult = await validator.ValidateAsync(command, cancellationToken);
        if (!validationResult.IsValid)
        {
            return TypedResults.ValidationProblem(validationResult.ToErrorDictionary());
        }

        var created = await handler.HandleAsync(command, cancellationToken);
        var response = PartnerResponse.FromDto(created);
        return TypedResults.Created($"/api/v1/partners/{response.Id}", response);
    }

    internal static async Task<Results<Ok<PagedResponse<PartnerResponse>>, ValidationProblem>> GetPartnersAsync(
        [FromQuery] string? search,
        [FromQuery] string? tier,
        [FromQuery] string? status,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        IValidator<GetPartnersQuery> validator,
        IQueryHandler<GetPartnersQuery, PagedResult<PartnerDto>> handler,
        CancellationToken cancellationToken)
    {
        var query = new GetPartnersQuery(search, tier, status, page, pageSize);

        var validationResult = await validator.ValidateAsync(query, cancellationToken);
        if (!validationResult.IsValid)
        {
            return TypedResults.ValidationProblem(validationResult.ToErrorDictionary());
        }

        var result = await handler.HandleAsync(query, cancellationToken);
        var response = new PagedResponse<PartnerResponse>(
            result.Items.Select(PartnerResponse.FromDto).ToList(),
            result.Page,
            result.PageSize,
            result.TotalCount,
            result.TotalPages);

        return TypedResults.Ok(response);
    }

    internal static async Task<Results<Ok<PartnerResponse>, ProblemHttpResult>> GetPartnerByIdAsync(
        Guid id,
        IQueryHandler<GetPartnerByIdQuery, PartnerDto?> handler,
        CancellationToken cancellationToken)
    {
        var partner = await handler.HandleAsync(new GetPartnerByIdQuery(id), cancellationToken);
        if (partner is null)
        {
            return NotFoundProblem(id);
        }

        return TypedResults.Ok(PartnerResponse.FromDto(partner));
    }

    internal static async Task<Results<Ok<PartnerResponse>, ValidationProblem, ProblemHttpResult>> UpdatePartnerAsync(
        Guid id,
        UpdatePartnerRequest request,
        IValidator<UpdatePartnerCommand> validator,
        ICommandHandler<UpdatePartnerCommand, PartnerDto?> handler,
        CancellationToken cancellationToken)
    {
        var command = new UpdatePartnerCommand(
            id,
            request.Name,
            request.TaxId,
            request.Email,
            request.Tier,
            request.Status);

        var validationResult = await validator.ValidateAsync(command, cancellationToken);
        if (!validationResult.IsValid)
        {
            return TypedResults.ValidationProblem(validationResult.ToErrorDictionary());
        }

        var updated = await handler.HandleAsync(command, cancellationToken);
        if (updated is null)
        {
            return NotFoundProblem(id);
        }

        return TypedResults.Ok(PartnerResponse.FromDto(updated));
    }

    internal static async Task<Results<NoContent, ProblemHttpResult>> DeletePartnerAsync(
        Guid id,
        ICommandHandler<DeletePartnerCommand, bool> handler,
        CancellationToken cancellationToken)
    {
        var deleted = await handler.HandleAsync(new DeletePartnerCommand(id), cancellationToken);
        if (!deleted)
        {
            return NotFoundProblem(id);
        }

        return TypedResults.NoContent();
    }

    private static ProblemHttpResult NotFoundProblem(Guid id) => TypedResults.Problem(
        title: "Not Found",
        detail: $"Partner '{id}' was not found.",
        statusCode: StatusCodes.Status404NotFound);
}
