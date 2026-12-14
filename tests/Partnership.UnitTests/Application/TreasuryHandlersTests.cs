using NSubstitute;
using Partnership.Application.CapTable.Ports;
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
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var equity = CompanyEquity.Create(10_000, DateTimeOffset.UtcNow);
        repo.GetOrCreateCompanyEquityAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(equity);
        ledgerRepo.GetCurrentDistributedQuotasAsync(Arg.Any<CancellationToken>()).Returns(4_000L);
        ledgerRepo.ResolveActorDisplayNameAsync(Arg.Any<Guid?>(), Arg.Any<string?>(), Arg.Any<CancellationToken>())
            .Returns("Admin User");

        var handler = new RegisterTreasuryIntakeCommandHandler(
            repo,
            ledgerRepo,
            new RegisterTreasuryIntakeCommandValidator());

        var result = await handler.HandleAsync(
            new RegisterTreasuryIntakeCommand(2500, 15.00m, Today, QuotaLotOrigin.CapitalIncrease, "Series A"));

        Assert.Equal("Treasury", result.OwnerType);
        Assert.Equal(2500, result.TotalQuotas);
        Assert.Equal(2500, result.AvailableQuotas);
        Assert.Equal(12_500, equity.TotalAuthorized);
        await repo.Received(1).AddLotAsync(Arg.Any<QuotaLot>(), Arg.Any<CancellationToken>());
        await ledgerRepo.Received(1).AddAsync(
            Arg.Is<CapTableLedgerEntry>(e =>
                e.EventType == CapTableLedgerEventType.Intake &&
                e.Quantity == 2500 &&
                e.EffectiveDate == Today &&
                e.ActorDisplayName == "Admin User" &&
                e.TotalAuthorizedBefore == 10_000 &&
                e.TotalAuthorizedAfter == 12_500 &&
                e.InTreasuryBefore == 6_000 &&
                e.InTreasuryAfter == 8_500),
            Arg.Any<CancellationToken>());
        await repo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task WriteOffTreasuryLot_RejectsWhenExceedingUnreservedTreasury()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var lot = QuotaLot.CreateTreasuryIntake(1000, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);
        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetTotalTreasuryAvailableAsync(Arg.Any<CancellationToken>()).Returns(1000L);
        repo.GetReservedByActiveCampaignsAsync(Arg.Any<CancellationToken>()).Returns(700L);

        var handler = new WriteOffTreasuryLotCommandHandler(
            repo,
            ledgerRepo,
            new WriteOffTreasuryLotCommandValidator());

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            handler.HandleAsync(new WriteOffTreasuryLotCommand(lot.Id, 301, "Exceeds unreserved")));

        Assert.Equal("treasury.reserved_by_active_campaigns", ex.Code);
        Assert.Equal(1000, lot.AvailableQuotas);
        await ledgerRepo.DidNotReceive().AddAsync(Arg.Any<CapTableLedgerEntry>(), Arg.Any<CancellationToken>());
        await repo.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task WriteOffTreasuryLot_DecrementsLotAndCompanyEquity()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var lot = QuotaLot.CreateTreasuryIntake(1000, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);
        var equity = CompanyEquity.Create(1000, DateTimeOffset.UtcNow);

        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetTotalTreasuryAvailableAsync(Arg.Any<CancellationToken>()).Returns(1000L);
        repo.GetReservedByActiveCampaignsAsync(Arg.Any<CancellationToken>()).Returns(0L);
        repo.GetOrCreateCompanyEquityAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(equity);
        ledgerRepo.GetCurrentDistributedQuotasAsync(Arg.Any<CancellationToken>()).Returns(0L);
        ledgerRepo.ResolveActorDisplayNameAsync(Arg.Any<Guid?>(), Arg.Any<string?>(), Arg.Any<CancellationToken>())
            .Returns("CFO User");

        var handler = new WriteOffTreasuryLotCommandHandler(
            repo,
            ledgerRepo,
            new WriteOffTreasuryLotCommandValidator());

        var result = await handler.HandleAsync(
            new WriteOffTreasuryLotCommand(lot.Id, 1000, "Full cancellation"));

        Assert.Equal(0, result.TotalQuotas);
        Assert.Equal("Cancelled", result.Status);
        Assert.Equal(0, equity.TotalAuthorized);
        await ledgerRepo.Received(1).AddAsync(
            Arg.Is<CapTableLedgerEntry>(e =>
                e.EventType == CapTableLedgerEventType.WriteOff &&
                e.Quantity == 1000 &&
                e.SourceLotId == lot.Id &&
                e.TotalAuthorizedAfter == 0 &&
                e.InTreasuryAfter == 0),
            Arg.Any<CancellationToken>());
        await repo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }
}
