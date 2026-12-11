using FluentValidation;
using NSubstitute;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.CapTable.Queries.ExportCapTableLedger;
using Partnership.Application.CapTable.Queries.GetCapTableEvolution;
using Partnership.Application.CapTable.Queries.GetCapTableLedger;
using Partnership.Domain.CapTable;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class CapTableLedgerHandlersTests
{
    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }

    [Fact]
    public async Task GetCapTableLedgerQueryHandler_RejectsInvalidRangeAndPageSize()
    {
        var repo = Substitute.For<ICapTableLedgerRepository>();
        var handler = new GetCapTableLedgerQueryHandler(repo, new GetCapTableLedgerQueryValidator());

        await Should.ThrowAsync<ValidationException>(() =>
            handler.HandleAsync(new GetCapTableLedgerQuery(
                From: new DateOnly(2026, 12, 10),
                To: new DateOnly(2026, 12, 01))));

        await Should.ThrowAsync<ValidationException>(() =>
            handler.HandleAsync(new GetCapTableLedgerQuery(PageSize: 101)));

        await Should.ThrowAsync<ValidationException>(() =>
            handler.HandleAsync(new GetCapTableLedgerQuery(EventType: "UnknownEvent")));
    }

    [Fact]
    public async Task ExportCapTableLedgerQueryHandler_NeutralizesFormulaInjectionAndBuildsRfc4180Csv()
    {
        var repo = Substitute.For<ICapTableLedgerRepository>();
        var dto = new CapTableLedgerEntryDto(
            Guid.NewGuid(),
            42,
            "WriteOff",
            new DateTimeOffset(2026, 12, 10, 14, 0, 0, TimeSpan.Zero),
            null,
            Guid.NewGuid(),
            "Admin",
            Guid.NewGuid(),
            null,
            null,
            null,
            500,
            10m,
            "QuotaLot",
            Guid.NewGuid(),
            "=CMD() malicious, \"quoted\" note",
            100_000, 40_000, 60_000,
            99_500, 39_500, 60_000);

        repo.GetLedgerForExportAsync(Arg.Any<CapTableLedgerFilter>(), 1000, Arg.Any<CancellationToken>())
            .Returns(([dto], true));

        var handler = new ExportCapTableLedgerQueryHandler(
            repo,
            new ExportCapTableLedgerQueryValidator(),
            new FixedTimeProvider(new DateTimeOffset(2026, 12, 11, 12, 0, 0, TimeSpan.Zero)));

        var result = await handler.HandleAsync(new ExportCapTableLedgerQuery());

        result.IsTruncated.ShouldBeTrue();
        result.ExportedCount.ShouldBe(1);
        result.FileName.ShouldBe("cap-table-ledger-2026-12-11.csv");
        result.CsvContent.ShouldContain("\"'=CMD() malicious, \"\"quoted\"\" note\"");
    }

    [Fact]
    public async Task GetCapTableEvolutionQueryHandler_AggregatesDailySnapshotsWithCarryForward()
    {
        var repo = Substitute.For<ICapTableLedgerRepository>();
        var prior = CapTableLedgerEntry.CreateIntake(
            Guid.NewGuid(), 100_000, 10m, new DateOnly(2026, 8, 1),
            null, "System Seed", 0, 0, "Founding",
            new DateTimeOffset(2026, 8, 1, 10, 0, 0, TimeSpan.Zero));

        var day1First = CapTableLedgerEntry.CreateAdhesionAllocation(
            Guid.NewGuid(), Guid.NewGuid(), 20_000, 10m,
            null, "Admin", 100_000, 0, "Alloc 1",
            new DateTimeOffset(2026, 10, 5, 9, 0, 0, TimeSpan.Zero));

        var day1Second = CapTableLedgerEntry.CreateAdhesionAllocation(
            Guid.NewGuid(), Guid.NewGuid(), 10_000, 10m,
            null, "Admin", 100_000, 20_000, "Alloc 2",
            new DateTimeOffset(2026, 10, 5, 16, 0, 0, TimeSpan.Zero));

        repo.GetLatestBeforeAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(prior);
        repo.GetEvolutionEntriesAsync(Arg.Any<DateTimeOffset?>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns([day1First, day1Second]);

        var handler = new GetCapTableEvolutionQueryHandler(
            repo,
            new GetCapTableEvolutionQueryValidator(),
            new FixedTimeProvider(new DateTimeOffset(2026, 12, 11, 12, 0, 0, TimeSpan.Zero)));

        var result = await handler.HandleAsync(new GetCapTableEvolutionQuery("90d"));

        result.Range.ShouldBe("90d");
        result.Points.Count.ShouldBe(3); // Opening carry-forward (Sep 12) + Oct 5 (2 events) + Closing carry-forward (Dec 11)
        result.Points[0].Date.ShouldBe(new DateOnly(2026, 9, 12));
        result.Points[0].EventCount.ShouldBe(0);
        result.Points[0].InTreasury.ShouldBe(100_000);

        result.Points[1].Date.ShouldBe(new DateOnly(2026, 10, 5));
        result.Points[1].EventCount.ShouldBe(2);
        result.Points[1].Distributed.ShouldBe(30_000);
        result.Points[1].InTreasury.ShouldBe(70_000);

        result.Points[2].Date.ShouldBe(new DateOnly(2026, 12, 11));
        result.Points[2].EventCount.ShouldBe(0);
        result.Points[2].Distributed.ShouldBe(30_000);
    }
}
