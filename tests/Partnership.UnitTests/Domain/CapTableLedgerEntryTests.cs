using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class CapTableLedgerEntryTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void CreateIntake_ComputesBeforeAndAfterSnapshotsConsistently()
    {
        var lotId = Guid.NewGuid();
        var actorId = Guid.NewGuid();
        var effectiveDate = new DateOnly(2026, 11, 1);

        var entry = CapTableLedgerEntry.CreateIntake(
            targetLotId: lotId,
            quantity: 20_000,
            unitValue: 12.5m,
            effectiveDate: effectiveDate,
            actorUserId: actorId,
            actorDisplayName: "Wladimir Lotufo",
            totalAuthorizedBefore: 100_000,
            distributedBefore: 60_000,
            notes: "Series A intake",
            occurredAt: Now);

        entry.EventType.ShouldBe(CapTableLedgerEventType.Intake);
        entry.OccurredAt.ShouldBe(Now);
        entry.EffectiveDate.ShouldBe(effectiveDate);
        entry.TargetLotId.ShouldBe(lotId);
        entry.TotalAuthorizedBefore.ShouldBe(100_000);
        entry.InTreasuryBefore.ShouldBe(40_000);
        entry.DistributedBefore.ShouldBe(60_000);
        entry.TotalAuthorizedAfter.ShouldBe(120_000);
        entry.InTreasuryAfter.ShouldBe(60_000);
        entry.DistributedAfter.ShouldBe(60_000);
    }

    [Fact]
    public void Create_RejectsInconsistentBalancesAndNonPositiveQuantity()
    {
        var qtyEx = Should.Throw<DomainException>(() =>
            CapTableLedgerEntry.Create(
                CapTableLedgerEventType.Intake,
                Now,
                null,
                null,
                "Admin",
                null,
                null,
                null,
                quantity: 0,
                unitValue: 10m,
                referenceType: "QuotaLot",
                referenceId: null,
                notes: null,
                100, 100, 0, 100, 100, 0));
        qtyEx.Code.ShouldBe("ledger.invalid_quantity");

        var balanceEx = Should.Throw<DomainException>(() =>
            CapTableLedgerEntry.Create(
                CapTableLedgerEventType.WriteOff,
                Now,
                null,
                null,
                "Admin",
                null,
                null,
                null,
                quantity: 10,
                unitValue: 10m,
                referenceType: "QuotaLot",
                referenceId: null,
                notes: "Reason",
                100, 60, 40, 90, 60, 40));
        balanceEx.Code.ShouldBe("ledger.inconsistent_after_balance");
    }
}
