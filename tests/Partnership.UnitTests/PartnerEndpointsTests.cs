using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using NSubstitute;
using Partnership.Api.Contracts;
using Partnership.Api.Endpoints;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Commands.CreatePartner;
using Partnership.Application.Partners.Commands.DeletePartner;
using Partnership.Application.Partners.Commands.UpdatePartner;
using Partnership.Application.Partners.Queries.GetPartnerById;
using Partnership.Application.Partners.Queries.GetPartners;
using Partnership.Domain.Partners;
using Partnership.UnitTests.Builders;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class PartnerEndpointsTests
{
    [Fact]
    public async Task CreatePartnerAsync_WithValidRequest_ShouldReturn201CreatedAndForwardCommand()
    {
        var builder = PartnerBuilder.Default()
            .WithName("Globex Corp")
            .WithTier(PartnerTier.Gold)
            .WithStatus(PartnerStatus.Pending);
        var request = builder.BuildCreateRequest();
        var expectedDto = PartnerDto.FromEntity(builder.Build());
        var expectedResponse = PartnerResponse.FromDto(expectedDto);
        var validator = new CreatePartnerCommandValidator();
        var handler = Substitute.For<ICommandHandler<CreatePartnerCommand, PartnerDto>>();
        using var cts = new CancellationTokenSource();

        handler
            .HandleAsync(
                Arg.Is<CreatePartnerCommand>(c =>
                    c.Name == request.Name
                    && c.TaxId == request.TaxId
                    && c.Email == request.Email
                    && c.Tier == request.Tier
                    && c.Status == request.Status),
                cts.Token)
            .Returns(expectedDto);

        var result = await PartnerEndpoints.CreatePartnerAsync(request, validator, handler, cts.Token);

        var created = result.Result.ShouldBeOfType<Created<PartnerResponse>>();
        created.Location.ShouldBe($"/api/v1/partners/{expectedResponse.Id}");
        created.Value.ShouldBe(expectedResponse);
        await handler.Received(1).HandleAsync(Arg.Any<CreatePartnerCommand>(), cts.Token);
    }

    [Fact]
    public async Task CreatePartnerAsync_WithInvalidRequest_ShouldReturnValidationProblemWithoutCallingHandler()
    {
        var invalidRequest = PartnerBuilder.Default()
            .WithName("   ")
            .WithEmail("invalid-email")
            .BuildCreateRequest();
        var validator = new CreatePartnerCommandValidator();
        var handler = Substitute.For<ICommandHandler<CreatePartnerCommand, PartnerDto>>();

        var result = await PartnerEndpoints.CreatePartnerAsync(invalidRequest, validator, handler, CancellationToken.None);

        var validationProblem = result.Result.ShouldBeOfType<ValidationProblem>();
        validationProblem.ProblemDetails.Errors.ShouldContainKey("name");
        validationProblem.ProblemDetails.Errors.ShouldContainKey("email");
        await handler.DidNotReceiveWithAnyArgs().HandleAsync(default!, default);
    }

    [Fact]
    public async Task GetPartnersAsync_WithValidFilters_ShouldReturn200OkAndForwardQuery()
    {
        var partnerDto = PartnerDto.FromEntity(
            PartnerBuilder.Default().WithTier(PartnerTier.Gold).WithStatus(PartnerStatus.Active).Build());
        var expectedPage = PagedResult<PartnerDto>.Create([partnerDto], page: 2, pageSize: 10, totalCount: 11);
        var validator = new GetPartnersQueryValidator();
        var handler = Substitute.For<IQueryHandler<GetPartnersQuery, PagedResult<PartnerDto>>>();
        using var cts = new CancellationTokenSource();

        handler
            .HandleAsync(
                Arg.Is<GetPartnersQuery>(q =>
                    q.Search == " acme "
                    && q.Tier == "gold"
                    && q.Status == "active"
                    && q.Page == 2
                    && q.PageSize == 10),
                cts.Token)
            .Returns(expectedPage);

        var result = await PartnerEndpoints.GetPartnersAsync(
            search: " acme ",
            tier: "gold",
            status: "active",
            page: 2,
            pageSize: 10,
            validator: validator,
            handler: handler,
            cancellationToken: cts.Token);

        var ok = result.Result.ShouldBeOfType<Ok<PagedResponse<PartnerResponse>>>();
        ok.Value.ShouldNotBeNull();
        ok.Value.TotalCount.ShouldBe(11);
        ok.Value.TotalPages.ShouldBe(2);
        ok.Value.Items.ShouldHaveSingleItem().Id.ShouldBe(partnerDto.Id);
    }

    [Fact]
    public async Task GetPartnerByIdAsync_WhenNotFound_ShouldReturn404Problem()
    {
        var missingId = Guid.NewGuid();
        var handler = Substitute.For<IQueryHandler<GetPartnerByIdQuery, PartnerDto?>>();
        handler.HandleAsync(new GetPartnerByIdQuery(missingId), Arg.Any<CancellationToken>()).Returns((PartnerDto?)null);

        var result = await PartnerEndpoints.GetPartnerByIdAsync(missingId, handler, CancellationToken.None);

        var problem = result.Result.ShouldBeOfType<ProblemHttpResult>();
        problem.StatusCode.ShouldBe(StatusCodes.Status404NotFound);
        problem.ProblemDetails.Detail.ShouldNotBeNull().ShouldContain(missingId.ToString());
    }

    [Fact]
    public async Task UpdatePartnerAsync_WhenPartnerExists_ShouldReturn200Ok()
    {
        var builder = PartnerBuilder.Default().WithName("Updated Partner").WithTier(PartnerTier.Gold);
        var entity = builder.Build();
        var request = builder.BuildUpdateRequest();
        var expectedDto = PartnerDto.FromEntity(entity);
        var validator = new UpdatePartnerCommandValidator();
        var handler = Substitute.For<ICommandHandler<UpdatePartnerCommand, PartnerDto?>>();

        handler
            .HandleAsync(Arg.Is<UpdatePartnerCommand>(c => c.Id == entity.Id), Arg.Any<CancellationToken>())
            .Returns(expectedDto);

        var result = await PartnerEndpoints.UpdatePartnerAsync(entity.Id, request, validator, handler, CancellationToken.None);

        var ok = result.Result.ShouldBeOfType<Ok<PartnerResponse>>();
        ok.Value.ShouldBe(PartnerResponse.FromDto(expectedDto));
    }

    [Fact]
    public async Task DeletePartnerAsync_WhenPartnerExists_ShouldReturn204NoContent()
    {
        var partnerId = Guid.NewGuid();
        var handler = Substitute.For<ICommandHandler<DeletePartnerCommand, bool>>();
        handler.HandleAsync(new DeletePartnerCommand(partnerId), Arg.Any<CancellationToken>()).Returns(true);

        var result = await PartnerEndpoints.DeletePartnerAsync(partnerId, handler, CancellationToken.None);

        result.Result.ShouldBeOfType<NoContent>();
    }

    [Fact]
    public async Task DeletePartnerAsync_WhenPartnerDoesNotExist_ShouldReturn404Problem()
    {
        var partnerId = Guid.NewGuid();
        var handler = Substitute.For<ICommandHandler<DeletePartnerCommand, bool>>();
        handler.HandleAsync(new DeletePartnerCommand(partnerId), Arg.Any<CancellationToken>()).Returns(false);

        var result = await PartnerEndpoints.DeletePartnerAsync(partnerId, handler, CancellationToken.None);

        var problem = result.Result.ShouldBeOfType<ProblemHttpResult>();
        problem.StatusCode.ShouldBe(StatusCodes.Status404NotFound);
    }
}
