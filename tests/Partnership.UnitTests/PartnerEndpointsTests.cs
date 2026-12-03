using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using NSubstitute;
using Partnership.Api.Contracts;
using Partnership.Domain.Partners;
using Partnership.Api.Endpoints;
using Partnership.Api.Services;
using Partnership.UnitTests.Builders;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class PartnerEndpointsTests
{
    [Fact]
    public async Task CreatePartnerAsync_WithValidRequest_ShouldReturn201CreatedAndForwardRequest()
    {
        // Arrange
        var builder = PartnerBuilder.Default()
            .WithName("Globex Corp")
            .WithTier(PartnerTier.Gold)
            .WithStatus(PartnerStatus.Pending);
        var request = builder.BuildCreateRequest();
        var expectedResponse = builder.BuildResponse();
        var writeService = Substitute.For<IPartnerWriteService>();
        using var cts = new CancellationTokenSource();

        writeService
            .CreateAsync(request, cts.Token)
            .Returns(expectedResponse);

        // Act
        var result = await PartnerEndpoints.CreatePartnerAsync(request, writeService, cts.Token);

        // Assert
        var created = result.Result.ShouldBeOfType<Created<PartnerResponse>>();
        created.Location.ShouldBe($"/api/v1/partners/{expectedResponse.Id}");
        created.Value.ShouldBe(expectedResponse);
        await writeService.Received(1).CreateAsync(request, cts.Token);
    }

    [Fact]
    public async Task CreatePartnerAsync_WithInvalidRequest_ShouldReturnValidationProblemWithoutCallingService()
    {
        // Arrange
        var invalidRequest = PartnerBuilder.Default()
            .WithName("   ")
            .WithEmail("invalid-email")
            .BuildCreateRequest();
        var writeService = Substitute.For<IPartnerWriteService>();

        // Act
        var result = await PartnerEndpoints.CreatePartnerAsync(invalidRequest, writeService, CancellationToken.None);

        // Assert
        var validationProblem = result.Result.ShouldBeOfType<ValidationProblem>();
        validationProblem.ProblemDetails.Errors.ShouldContainKey("name");
        validationProblem.ProblemDetails.Errors.ShouldContainKey("email");
        await writeService.DidNotReceiveWithAnyArgs().CreateAsync(default!, default);
    }

    [Fact]
    public async Task GetPartnersAsync_WithValidFilters_ShouldReturn200OkAndForwardParsedQuery()
    {
        // Arrange
        var partner = PartnerBuilder.Default().WithTier(PartnerTier.Gold).WithStatus(PartnerStatus.Active).BuildResponse();
        var expectedPage = PagedResponse<PartnerResponse>.Create([partner], page: 2, pageSize: 10, totalCount: 11);
        var readService = Substitute.For<IPartnerReadService>();
        using var cts = new CancellationTokenSource();

        readService
            .GetPagedAsync(
                Arg.Is<PartnerListQuery>(q =>
                    q.Search == "acme"
                    && q.Tier == PartnerTier.Gold
                    && q.Status == PartnerStatus.Active
                    && q.Page == 2
                    && q.PageSize == 10),
                cts.Token)
            .Returns(expectedPage);

        // Act
        var result = await PartnerEndpoints.GetPartnersAsync(
            search: " acme ",
            tier: "gold",
            status: "active",
            page: 2,
            pageSize: 10,
            readService: readService,
            cancellationToken: cts.Token);

        // Assert
        var ok = result.Result.ShouldBeOfType<Ok<PagedResponse<PartnerResponse>>>();
        ok.Value.ShouldBe(expectedPage);
    }

    [Fact]
    public async Task GetPartnerByIdAsync_WhenNotFound_ShouldReturn404Problem()
    {
        // Arrange
        var missingId = Guid.NewGuid();
        var readService = Substitute.For<IPartnerReadService>();
        readService.GetByIdAsync(missingId, Arg.Any<CancellationToken>()).Returns((PartnerResponse?)null);

        // Act
        var result = await PartnerEndpoints.GetPartnerByIdAsync(missingId, readService, CancellationToken.None);

        // Assert
        var problem = result.Result.ShouldBeOfType<ProblemHttpResult>();
        problem.StatusCode.ShouldBe(StatusCodes.Status404NotFound);
        problem.ProblemDetails.Detail.ShouldNotBeNull().ShouldContain(missingId.ToString());
    }

    [Fact]
    public async Task UpdatePartnerAsync_WhenPartnerExists_ShouldReturn200Ok()
    {
        // Arrange
        var builder = PartnerBuilder.Default().WithName("Updated Partner").WithTier(PartnerTier.Gold);
        var partnerId = builder.Build().Id;
        var request = builder.BuildUpdateRequest();
        var expectedResponse = builder.BuildResponse();
        var writeService = Substitute.For<IPartnerWriteService>();

        writeService
            .UpdateAsync(partnerId, request, Arg.Any<CancellationToken>())
            .Returns(expectedResponse);

        // Act
        var result = await PartnerEndpoints.UpdatePartnerAsync(partnerId, request, writeService, CancellationToken.None);

        // Assert
        var ok = result.Result.ShouldBeOfType<Ok<PartnerResponse>>();
        ok.Value.ShouldBe(expectedResponse);
    }

    [Fact]
    public async Task DeletePartnerAsync_WhenPartnerExists_ShouldReturn204NoContent()
    {
        // Arrange
        var partnerId = Guid.NewGuid();
        var writeService = Substitute.For<IPartnerWriteService>();
        writeService.DeleteAsync(partnerId, Arg.Any<CancellationToken>()).Returns(true);

        // Act
        var result = await PartnerEndpoints.DeletePartnerAsync(partnerId, writeService, CancellationToken.None);

        // Assert
        result.Result.ShouldBeOfType<NoContent>();
    }

    [Fact]
    public async Task DeletePartnerAsync_WhenPartnerDoesNotExist_ShouldReturn404Problem()
    {
        // Arrange
        var partnerId = Guid.NewGuid();
        var writeService = Substitute.For<IPartnerWriteService>();
        writeService.DeleteAsync(partnerId, Arg.Any<CancellationToken>()).Returns(false);

        // Act
        var result = await PartnerEndpoints.DeletePartnerAsync(partnerId, writeService, CancellationToken.None);

        // Assert
        var problem = result.Result.ShouldBeOfType<ProblemHttpResult>();
        problem.StatusCode.ShouldBe(StatusCodes.Status404NotFound);
    }
}
