using NSubstitute;
using Partnership.Application.Treasury;
using Partnership.Application.Treasury.Commands.RegisterTreasuryIntake;
using Partnership.Application.Treasury.Commands.WriteOffTreasuryLot;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Partnership.Domain.Treasury;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class TreasuryHandlersTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTimeOffset.UtcNow.UtcDateTime);

    [Fact]
    public async Task RegisterTreasuryIntake_PersistsLotAndIncrementsCompanyEquity()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var equity = CompanyEquity.Create(10_000, DateTimeOffset.UtcNow);
        repo.GetOrCreateCompanyEquityAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(equity);

        var handler = new RegisterTreasuryIntakeCommandHandler(
            repo,
            new RegisterTreasuryIntakeCommandValidator());

        var result = await handler.HandleAsync(
            new RegisterTreasuryIntakeCommand(2500, 15.00m, Today, QuotaLotOrigin.CapitalIncrease, "Series A"));

        Assert.Equal("Treasury", result.OwnerType);
        Assert.Equal(2500, result.TotalQuotas);
        Assert.Equal(2500, result.AvailableQuotas);
        Assert.Equal(12_500, equity.TotalAuthorized);
        await repo.Received(1).AddLotAsync(Arg.Any<QuotaLot>(), Arg.Any<CancellationToken>());
        await repo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task WriteOffTreasuryLot_RejectsWhenExceedingUnreservedTreasury()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var lot = QuotaLot.CreateTreasuryIntake(1000, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);
        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetTotalTreasuryAvailableAsync(Arg.Any<CancellationToken>()).Returns(1000L);
        repo.GetReservedByActiveCampaignsAsync(Arg.Any<CancellationToken>()).Returns(700L);

        var handler = new WriteOffTreasuryLotCommandHandler(
            repo,
            new WriteOffTreasuryLotCommandValidator());

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            handler.HandleAsync(new WriteOffTreasuryLotCommand(lot.Id, 301, "Exceeds unreserved")));

        Assert.Equal("treasury.reserved_by_active_campaigns", ex.Code);
        Assert.Equal(1000, lot.AvailableQuotas);
        await repo.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task WriteOffTreasuryLot_DecrementsLotAndCompanyEquity()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var lot = QuotaLot.CreateTreasuryIntake(1000, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);
        var equity = CompanyEquity.Create(1000, DateTimeOffset.UtcNow);

        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetTotalTreasuryAvailableAsync(Arg.Any<CancellationToken>()).Returns(1000L);
        repo.GetReservedByActiveCampaignsAsync(Arg.Any<CancellationToken>()).Returns(0L);
        repo.GetOrCreateCompanyEquityAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(equity);

        var handler = new WriteOffTreasuryLotCommandHandler(
            repo,
            new WriteOffTreasuryLotCommandValidator());

        var result = await handler.HandleAsync(
            new WriteOffTreasuryLotCommand(lot.Id, 1000, "Full cancellation"));

        Assert.Equal(0, result.TotalQuotas);
        Assert.Equal("Cancelled", result.Status);
        Assert.Equal(0, equity.TotalAuthorized);
        await repo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }
}
