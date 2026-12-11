using Partnership.Domain.Common;
using Partnership.Domain.Treasury;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class QuotaLotTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 11);

    [Fact]
    public void CreateTreasuryIntake_SetsAvailableEqualToTotal_AndActiveStatus()
    {
        var lot = QuotaLot.CreateTreasuryIntake(
            totalQuotas: 5000,
            unitAccountingValue: 12.50m,
            acquisitionDate: Today,
            origin: QuotaLotOrigin.CapitalIncrease,
            notes: "  Board resolution #42  ",
            utcNow: Now);

        Assert.Equal(QuotaLotOwnerType.Treasury, lot.OwnerType);
        Assert.Null(lot.PartnerId);
        Assert.Equal(5000, lot.TotalQuotas);
        Assert.Equal(5000, lot.AvailableQuotas);
        Assert.Equal(0, lot.LockedQuotas);
        Assert.Equal(0, lot.InNegotiationQuotas);
        Assert.Equal(12.50m, lot.UnitAccountingValue);
        Assert.Equal(Today, lot.AcquisitionDate);
        Assert.Equal(QuotaLotOrigin.CapitalIncrease, lot.Origin);
        Assert.Equal(QuotaLotStatus.Active, lot.Status);
        Assert.Equal("Board resolution #42", lot.Notes);
    }

    [Fact]
    public void CreateTreasuryIntake_RejectsFutureDateOrNonPositiveQuotas()
    {
        Assert.Throws<DomainException>(() =>
            QuotaLot.CreateTreasuryIntake(0, 10m, Today, QuotaLotOrigin.Founding, null, Now));

        Assert.Throws<DomainException>(() =>
            QuotaLot.CreateTreasuryIntake(100, -1m, Today, QuotaLotOrigin.Founding, null, Now));

        Assert.Throws<DomainException>(() =>
            QuotaLot.CreateTreasuryIntake(100, 10m, Today.AddDays(1), QuotaLotOrigin.Founding, null, Now));
    }

    [Fact]
    public void WriteOff_PartialAndFull_AppendsHistoryAndCancelsAtZero()
    {
        var lot = QuotaLot.CreateTreasuryIntake(1000, 10m, Today, QuotaLotOrigin.Founding, "Initial", Now);

        lot.WriteOff(400, "Partial reduction", Now.AddMinutes(5));
        Assert.Equal(600, lot.TotalQuotas);
        Assert.Equal(600, lot.AvailableQuotas);
        Assert.Equal(QuotaLotStatus.Active, lot.Status);
        Assert.Contains("Write-off -400: Partial reduction", lot.Notes);

        lot.WriteOff(600, "Full cancellation", Now.AddMinutes(10));
        Assert.Equal(0, lot.TotalQuotas);
        Assert.Equal(0, lot.AvailableQuotas);
        Assert.Equal(QuotaLotStatus.Cancelled, lot.Status);
        Assert.Contains("Write-off -400: Partial reduction", lot.Notes);
        Assert.Contains("Write-off -600: Full cancellation", lot.Notes);
    }

    [Fact]
    public void WriteOff_RejectsPartnerLot_NonActiveLot_AndExcessQuantity()
    {
        var partnerLot = QuotaLot.CreatePartnerLot(
            Guid.NewGuid(),
            500,
            10m,
            Today,
            QuotaLotOrigin.Founding,
            null,
            Now);

        var exPartner = Assert.Throws<DomainException>(() => partnerLot.WriteOff(100, "Invalid", Now));
        Assert.Equal("quotalot.not_treasury_lot", exPartner.Code);

        var treasuryLot = QuotaLot.CreateTreasuryIntake(200, 10m, Today, QuotaLotOrigin.Founding, null, Now);
        var exExcess = Assert.Throws<DomainException>(() => treasuryLot.WriteOff(201, "Too much", Now));
        Assert.Equal("quotalot.insufficient_available", exExcess.Code);

        treasuryLot.WriteOff(200, "Cancel all", Now);
        var exCancelled = Assert.Throws<DomainException>(() => treasuryLot.WriteOff(1, "Already cancelled", Now));
        Assert.Equal("quotalot.not_active", exCancelled.Code);
    }
}
