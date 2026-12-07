using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class CampaignDomainTests
{
    [Fact]
    public void Create_WithValidParameters_ShouldCreateDraftCampaign()
    {
        var now = DateTimeOffset.UtcNow;

        var campaign = Campaign.Create(
            "2027 H1 Expansion",
            new DateOnly(2027, 1, 1),
            new DateOnly(2027, 3, 31),
            10_000,
            12.50m,
            36,
            12,
            now);

        campaign.Status.ShouldBe(CampaignStatus.Draft);
        campaign.TotalQuotas.ShouldBe(10_000);
        campaign.RemainingQuotas.ShouldBe(10_000);
        campaign.Name.ShouldBe("2027 H1 Expansion");
    }

    [Fact]
    public void Create_WithEndDateBeforeStartDate_ShouldThrowDomainException()
    {
        var ex = Should.Throw<DomainException>(() =>
            Campaign.Create(
                "Invalid Period",
                new DateOnly(2027, 3, 1),
                new DateOnly(2027, 2, 1),
                1_000,
                10m,
                12,
                6,
                DateTimeOffset.UtcNow));

        ex.Code.ShouldBe("campaign.invalid_period");
    }

    [Fact]
    public void UpdateDraft_WhenActive_ShouldThrowDomainException()
    {
        var now = DateTimeOffset.UtcNow;
        var campaign = Campaign.Create("Test", new DateOnly(2027, 1, 1), new DateOnly(2027, 2, 1), 1_000, 10m, 12, 6, now);
        campaign.Publish(now);

        var ex = Should.Throw<DomainException>(() =>
            campaign.UpdateDraft("Edited", new DateOnly(2027, 1, 1), new DateOnly(2027, 2, 1), 2_000, 10m, 12, 6, now));

        ex.Code.ShouldBe("campaign.not_draft");
    }

    [Fact]
    public void PublishAndClose_ShouldFollowDraftToActiveToClosedLifecycle()
    {
        var now = DateTimeOffset.UtcNow;
        var campaign = Campaign.Create("Lifecycle", new DateOnly(2027, 1, 1), new DateOnly(2027, 2, 1), 1_000, 10m, 12, 6, now);

        campaign.Publish(now);
        campaign.Status.ShouldBe(CampaignStatus.Active);

        campaign.Close(now);
        campaign.Status.ShouldBe(CampaignStatus.Closed);
    }

    [Fact]
    public void ReserveQuotas_WhenActiveAndSufficient_ShouldDecrementRemainingQuotas()
    {
        var now = DateTimeOffset.UtcNow;
        var campaign = Campaign.Create("Active", new DateOnly(2027, 1, 1), new DateOnly(2027, 2, 1), 1_000, 10m, 12, 6, now);
        campaign.Publish(now);

        campaign.ReserveQuotas(300, now);

        campaign.RemainingQuotas.ShouldBe(700);
    }
}
