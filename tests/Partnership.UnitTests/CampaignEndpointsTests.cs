using Microsoft.AspNetCore.Http.HttpResults;
using NSubstitute;
using Partnership.Api.Endpoints;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Queries.GetCampaigns;
using Partnership.Application.Common.CQRS;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class CampaignEndpointsTests
{
    [Fact]
    public async Task GetCampaignsAsync_ShouldReturn200Ok()
    {
        var expected = new CampaignsSummaryDto([], 25_000);
        var handler = Substitute.For<IQueryHandler<GetCampaignsQuery, CampaignsSummaryDto>>();
        handler.HandleAsync(Arg.Any<GetCampaignsQuery>(), Arg.Any<CancellationToken>()).Returns(expected);

        var result = await CampaignEndpoints.GetCampaignsAsync(null, null, handler, CancellationToken.None);

        var ok = result.ShouldBeOfType<Ok<CampaignsSummaryDto>>();
        ok.Value.ShouldBe(expected);
    }

    [Fact]
    public async Task CreateCampaignAsync_WithValidRequest_ShouldReturn201Created()
    {
        var req = new UpsertCampaignRequest(
            "2027 H1",
            new DateOnly(2027, 1, 1),
            new DateOnly(2027, 3, 1),
            5_000,
            12.5m,
            36,
            12);
        var dto = new CampaignDto(Guid.NewGuid(), req.Name, req.StartDate, req.EndDate, 5_000, 5_000, 12.5m, 36, 12, "Draft");
        var validator = new CreateCampaignCommandValidator();
        var handler = Substitute.For<ICommandHandler<CreateCampaignCommand, CampaignDto>>();
        handler.HandleAsync(Arg.Any<CreateCampaignCommand>(), Arg.Any<CancellationToken>()).Returns(dto);

        var result = await CampaignEndpoints.CreateCampaignAsync(req, validator, handler, CancellationToken.None);

        var created = result.Result.ShouldBeOfType<Created<CampaignDto>>();
        created.Value.ShouldBe(dto);
    }
}
