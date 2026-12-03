using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Partnership.Api.Contracts;
using Partnership.Api.Services;

namespace Partnership.Api.Endpoints;

public static class PartnerEndpoints
{
    public static RouteGroupBuilder MapPartnerEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/partners")
            .WithTags("Partners");

        group.MapPost("/", CreatePartnerAsync)
            .WithName("CreatePartner")
            .WithSummary("Register a new partner")
            .Produces<PartnerResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/", GetPartnersAsync)
            .WithName("GetPartners")
            .WithSummary("List partners with optional filtering and pagination")
            .Produces<PagedResponse<PartnerResponse>>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest);

        group.MapGet("/{id:guid}", GetPartnerByIdAsync)
            .WithName("GetPartnerById")
            .WithSummary("Get an active partner by ID")
            .Produces<PartnerResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/{id:guid}", UpdatePartnerAsync)
            .WithName("UpdatePartner")
            .WithSummary("Update an existing partner")
            .Produces<PartnerResponse>(StatusCodes.Status200OK)
            .ProducesValidationProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("/{id:guid}", DeletePartnerAsync)
            .WithName("DeletePartner")
            .WithSummary("Soft-delete an active partner")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return group;
    }

    internal static async Task<Results<Created<PartnerResponse>, ValidationProblem>> CreatePartnerAsync(
        CreatePartnerRequest request,
        IPartnerWriteService writeService,
        CancellationToken cancellationToken)
    {
        var errors = PartnerRequestValidator.ValidateCreate(request);
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var created = await writeService.CreateAsync(request, cancellationToken);
        return TypedResults.Created($"/api/v1/partners/{created.Id}", created);
    }

    internal static async Task<Results<Ok<PagedResponse<PartnerResponse>>, ValidationProblem>> GetPartnersAsync(
        [FromQuery] string? search,
        [FromQuery] string? tier,
        [FromQuery] string? status,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        IPartnerReadService readService,
        CancellationToken cancellationToken)
    {
        var (query, errors) = PartnerRequestValidator.ValidateListQuery(search, tier, status, page, pageSize);
        if (query is null)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var result = await readService.GetPagedAsync(query, cancellationToken);
        return TypedResults.Ok(result);
    }

    internal static async Task<Results<Ok<PartnerResponse>, ProblemHttpResult>> GetPartnerByIdAsync(
        Guid id,
        IPartnerReadService readService,
        CancellationToken cancellationToken)
    {
        var partner = await readService.GetByIdAsync(id, cancellationToken);
        if (partner is null)
        {
            return NotFoundProblem(id);
        }

        return TypedResults.Ok(partner);
    }

    internal static async Task<Results<Ok<PartnerResponse>, ValidationProblem, ProblemHttpResult>> UpdatePartnerAsync(
        Guid id,
        UpdatePartnerRequest request,
        IPartnerWriteService writeService,
        CancellationToken cancellationToken)
    {
        var errors = PartnerRequestValidator.ValidateUpdate(request);
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var updated = await writeService.UpdateAsync(id, request, cancellationToken);
        if (updated is null)
        {
            return NotFoundProblem(id);
        }

        return TypedResults.Ok(updated);
    }

    internal static async Task<Results<NoContent, ProblemHttpResult>> DeletePartnerAsync(
        Guid id,
        IPartnerWriteService writeService,
        CancellationToken cancellationToken)
    {
        var deleted = await writeService.DeleteAsync(id, cancellationToken);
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
