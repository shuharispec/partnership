using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;
using Partnership.Domain.Treasury;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class CampaignLotTests
{
    [Fact]
    public void Create_And_Consume_Should_Track_RemainingQuotas()
    {
        var now = DateTimeOffset.UtcNow;
        var binding = CampaignLot.Create(Guid.NewGuid(), Guid.NewGuid(), 600, now);

        Assert.Equal(600, binding.RemainingQuotas);
        binding.Consume(250, now);
        Assert.Equal(250, binding.ConsumedQuotas);
        Assert.Equal(350, binding.RemainingQuotas);
    }

    [Fact]
    public void Consume_More_Than_Remaining_Should_Throw()
    {
        var now = DateTimeOffset.UtcNow;
        var binding = CampaignLot.Create(Guid.NewGuid(), Guid.NewGuid(), 100, now);

        var ex = Assert.Throws<DomainException>(() => binding.Consume(101, now));
        Assert.Equal("campaignlot.insufficient_remaining", ex.Code);
    }

    [Fact]
    public void QuotaLot_SettleToPartner_Should_Mark_Exhausted_When_Zero_Remains()
    {
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var treasuryLot = QuotaLot.CreateTreasuryIntake(500, 10m, today, QuotaLotOrigin.Founding, null, now);
        var partnerId = Guid.NewGuid();

        var child = treasuryLot.SettleToPartner(500, partnerId, 15m, today, "Campaign settlement", now);

        Assert.Equal(0, treasuryLot.TotalQuotas);
        Assert.Equal(0, treasuryLot.AvailableQuotas);
        Assert.Equal(QuotaLotStatus.Exhausted, treasuryLot.Status);

        Assert.Equal(QuotaLotOwnerType.Partner, child.OwnerType);
        Assert.Equal(partnerId, child.PartnerId);
        Assert.Equal(treasuryLot.Id, child.ParentLotId);
        Assert.Equal(500, child.TotalQuotas);
        Assert.Equal(15m, child.UnitAccountingValue);
        Assert.Equal(QuotaLotOrigin.Founding, child.Origin);
    }
}
