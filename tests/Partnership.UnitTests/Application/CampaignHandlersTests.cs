using NSubstitute;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Campaigns.Queries.GetCampaigns;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class CampaignHandlersTests
{
    [Fact]
    public async Task CreateCampaignCommandHandler_WhenExceedingTreasury_ShouldThrowDomainException()
    {
        var repo = Substitute.For<ICampaignRepository>();
        repo.GetAvailableTreasuryQuotasAsync(null, Arg.Any<CancellationToken>()).Returns(5_000);

        var handler = new CreateCampaignCommandHandler(repo);
        var command = new CreateCampaignCommand(
            "Too Big",
            new DateOnly(2027, 1, 1),
            new DateOnly(2027, 2, 1),
            10_000,
            10m,
            24,
            12);

        var ex = await Should.ThrowAsync<DomainException>(() => handler.HandleAsync(command, CancellationToken.None));
        ex.Code.ShouldBe("campaign.exceeds_treasury");
    }

    [Fact]
    public async Task CreateCampaignCommandHandler_WhenWithinTreasury_ShouldPersistDraft()
    {
        var repo = Substitute.For<ICampaignRepository>();
        repo.GetAvailableTreasuryQuotasAsync(null, Arg.Any<CancellationToken>()).Returns(20_000);

        var handler = new CreateCampaignCommandHandler(repo);
        var command = new CreateCampaignCommand(
            "2027 Expansion",
            new DateOnly(2027, 1, 1),
            new DateOnly(2027, 3, 1),
            5_000,
            12.5m,
            36,
            12);

        var result = await handler.HandleAsync(command, CancellationToken.None);

        result.Status.ShouldBe("Draft");
        result.TotalQuotas.ShouldBe(5_000);
        await repo.Received(1).AddAsync(Arg.Any<Campaign>(), Arg.Any<CancellationToken>());
        await repo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task GetCampaignsQueryHandler_ShouldForwardParsedStatusAndSearch()
    {
        var expected = new CampaignsSummaryDto([], 35_000);
        var readRepo = Substitute.For<ICampaignReadRepository>();
        readRepo.GetSummaryAsync("expansion", CampaignStatus.Active, Arg.Any<CancellationToken>()).Returns(expected);

        var handler = new GetCampaignsQueryHandler(readRepo);
        var result = await handler.HandleAsync(new GetCampaignsQuery(" expansion ", "active"), CancellationToken.None);

        result.ShouldBe(expected);
    }
}
