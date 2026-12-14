using NSubstitute;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Treasury;
using Partnership.Application.Treasury.Commands.TransferQuotaLot;
using Partnership.Application.Treasury.Ports;
using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Partnership.Domain.Treasury;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class TransferQuotaLotTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTimeOffset.UtcNow.UtcDateTime);

    [Fact]
    public async Task TransferQuotaLot_PartialTreasuryToPartner_SplitsLotSyncsCapTableAndLogsSplit()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var partnerId = Guid.NewGuid();
        var lot = QuotaLot.CreateTreasuryIntake(100, 12.50m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);

        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetPartnerHolderInfoAsync(partnerId, Arg.Any<CancellationToken>())
            .Returns(new PartnerHolderInfo(partnerId, "Ana Paula", true));
        repo.GetTotalTreasuryAvailableAsync(Arg.Any<CancellationToken>()).Returns(100L);
        repo.GetReservedByActiveCampaignsAsync(Arg.Any<CancellationToken>()).Returns(20L);

        ledgerRepo.GetCurrentTotalAuthorizedAsync(Arg.Any<CancellationToken>()).Returns(200L);
        ledgerRepo.GetCurrentDistributedQuotasAsync(Arg.Any<CancellationToken>()).Returns(100L);
        ledgerRepo.ResolveActorDisplayNameAsync(Arg.Any<Guid?>(), Arg.Any<string?>(), Arg.Any<CancellationToken>())
            .Returns("Admin Operator");

        var handler = new TransferQuotaLotCommandHandler(repo, ledgerRepo, new TransferQuotaLotCommandValidator());

        var result = await handler.HandleAsync(
            new TransferQuotaLotCommand(lot.Id, 40, "Partner", partnerId, "Grant to new partner"));

        Assert.Equal("Split", result.EventType);
        Assert.Equal(60, result.SourceLot.TotalQuotas);
        Assert.Equal(60, result.SourceLot.AvailableQuotas);
        Assert.Equal(40, result.TargetLot.TotalQuotas);
        Assert.Equal(lot.Id, result.TargetLot.ParentLotId);
        Assert.Equal(12.50m, result.TargetLot.UnitAccountingValue);
        Assert.Equal(partnerId, result.TargetLot.PartnerId);

        await repo.Received(1).AddLotAsync(Arg.Is<QuotaLot>(c => c.ParentLotId == lot.Id && c.TotalQuotas == 40), Arg.Any<CancellationToken>());
        await repo.Received(1).ApplyCapTableDeltaAsync(partnerId, 40, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        await ledgerRepo.Received(1).AddAsync(
            Arg.Is<CapTableLedgerEntry>(e =>
                e.EventType == CapTableLedgerEventType.Split &&
                e.SourceLotId == lot.Id &&
                e.TargetLotId == result.TargetLot.Id &&
                e.PartnerId == partnerId &&
                e.Quantity == 40 &&
                e.InTreasuryBefore == 100 &&
                e.InTreasuryAfter == 60 &&
                e.DistributedBefore == 100 &&
                e.DistributedAfter == 140),
            Arg.Any<CancellationToken>());
        await repo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task TransferQuotaLot_FullPartnerToPartner_ReassignsInPlaceAndLogsTransfer()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var partnerA = Guid.NewGuid();
        var partnerB = Guid.NewGuid();
        var lot = QuotaLot.CreatePartnerLot(partnerA, 100, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);

        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetPartnerHolderInfoAsync(partnerA, Arg.Any<CancellationToken>())
            .Returns(new PartnerHolderInfo(partnerA, "Partner A", true));
        repo.GetPartnerHolderInfoAsync(partnerB, Arg.Any<CancellationToken>())
            .Returns(new PartnerHolderInfo(partnerB, "Partner B", true));

        ledgerRepo.GetCurrentTotalAuthorizedAsync(Arg.Any<CancellationToken>()).Returns(200L);
        ledgerRepo.GetCurrentDistributedQuotasAsync(Arg.Any<CancellationToken>()).Returns(100L);
        ledgerRepo.ResolveActorDisplayNameAsync(Arg.Any<Guid?>(), Arg.Any<string?>(), Arg.Any<CancellationToken>())
            .Returns("Admin Operator");

        var handler = new TransferQuotaLotCommandHandler(repo, ledgerRepo, new TransferQuotaLotCommandValidator());

        var result = await handler.HandleAsync(
            new TransferQuotaLotCommand(lot.Id, 100, "Partner", partnerB, "Full secondary transfer"));

        Assert.Equal("Transfer", result.EventType);
        Assert.Equal(lot.Id, result.SourceLot.Id);
        Assert.Equal(lot.Id, result.TargetLot.Id);
        Assert.Equal(partnerB, lot.PartnerId);

        await repo.DidNotReceive().AddLotAsync(Arg.Any<QuotaLot>(), Arg.Any<CancellationToken>());
        await repo.Received(1).ApplyCapTableDeltaAsync(partnerA, -100, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        await repo.Received(1).ApplyCapTableDeltaAsync(partnerB, 100, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        await ledgerRepo.Received(1).AddAsync(
            Arg.Is<CapTableLedgerEntry>(e =>
                e.EventType == CapTableLedgerEventType.Transfer &&
                e.InTreasuryBefore == 100 &&
                e.InTreasuryAfter == 100 &&
                e.DistributedBefore == 100 &&
                e.DistributedAfter == 100),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task TransferQuotaLot_AllAvailableOfPartiallyLockedLot_SplitsToTreasury()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var partnerA = Guid.NewGuid();
        var lot = QuotaLot.CreatePartnerLot(partnerA, 100, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow, lockedQuotas: 30);

        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetPartnerHolderInfoAsync(partnerA, Arg.Any<CancellationToken>())
            .Returns(new PartnerHolderInfo(partnerA, "Partner A", true));

        ledgerRepo.GetCurrentTotalAuthorizedAsync(Arg.Any<CancellationToken>()).Returns(200L);
        ledgerRepo.GetCurrentDistributedQuotasAsync(Arg.Any<CancellationToken>()).Returns(100L);
        ledgerRepo.ResolveActorDisplayNameAsync(Arg.Any<Guid?>(), Arg.Any<string?>(), Arg.Any<CancellationToken>())
            .Returns("Admin Operator");

        var handler = new TransferQuotaLotCommandHandler(repo, ledgerRepo, new TransferQuotaLotCommandValidator());

        var result = await handler.HandleAsync(
            new TransferQuotaLotCommand(lot.Id, 70, "Treasury", null, "Buyback unlocked balance"));

        Assert.Equal("Split", result.EventType);
        Assert.Equal(30, lot.TotalQuotas);
        Assert.Equal(0, lot.AvailableQuotas);
        Assert.Equal(30, lot.LockedQuotas);
        Assert.Equal("Treasury", result.TargetLot.OwnerType);
        Assert.Equal(70, result.TargetLot.TotalQuotas);
        Assert.Equal(lot.Id, result.TargetLot.ParentLotId);

        await repo.Received(1).ApplyCapTableDeltaAsync(partnerA, -70, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        await ledgerRepo.Received(1).AddAsync(
            Arg.Is<CapTableLedgerEntry>(e =>
                e.EventType == CapTableLedgerEventType.Split &&
                e.InTreasuryBefore == 100 &&
                e.InTreasuryAfter == 170 &&
                e.DistributedBefore == 100 &&
                e.DistributedAfter == 30),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task TransferQuotaLot_RejectsReservedTreasuryAndInactivePartnerAndMissingLot()
    {
        var repo = Substitute.For<ITreasuryRepository>();
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var handler = new TransferQuotaLotCommandHandler(repo, ledgerRepo, new TransferQuotaLotCommandValidator());

        var missingId = Guid.NewGuid();
        repo.GetLotByIdAsync(missingId, Arg.Any<CancellationToken>()).Returns((QuotaLot?)null);
        var notFound = await Assert.ThrowsAsync<ResourceNotFoundException>(() =>
            handler.HandleAsync(new TransferQuotaLotCommand(missingId, 10, "Treasury", null, "Missing lot test")));
        Assert.Equal("quotalot.not_found", notFound.Code);

        var lot = QuotaLot.CreateTreasuryIntake(100, 10m, Today, QuotaLotOrigin.Founding, null, DateTimeOffset.UtcNow);
        var inactivePartner = Guid.NewGuid();
        repo.GetLotByIdAsync(lot.Id, Arg.Any<CancellationToken>()).Returns(lot);
        repo.GetPartnerHolderInfoAsync(inactivePartner, Arg.Any<CancellationToken>())
            .Returns(new PartnerHolderInfo(inactivePartner, "Suspended Partner", false));

        var inactiveEx = await Assert.ThrowsAsync<DomainException>(() =>
            handler.HandleAsync(new TransferQuotaLotCommand(lot.Id, 10, "Partner", inactivePartner, "Inactive partner test")));
        Assert.Equal("partner.not_active", inactiveEx.Code);

        var activePartner = Guid.NewGuid();
        repo.GetPartnerHolderInfoAsync(activePartner, Arg.Any<CancellationToken>())
            .Returns(new PartnerHolderInfo(activePartner, "Active Partner", true));
        repo.GetTotalTreasuryAvailableAsync(Arg.Any<CancellationToken>()).Returns(100L);
        repo.GetReservedByActiveCampaignsAsync(Arg.Any<CancellationToken>()).Returns(80L);

        var reservedEx = await Assert.ThrowsAsync<DomainException>(() =>
            handler.HandleAsync(new TransferQuotaLotCommand(lot.Id, 25, "Partner", activePartner, "Exceeds unreserved cap")));
        Assert.Equal("treasury.reserved_by_active_campaigns", reservedEx.Code);
    }

    [Fact]
    public void CapTableEntry_RemoveQuotas_DecrementsToZeroAndRejectsOverdraw()
    {
        var now = DateTimeOffset.UtcNow;
        var entry = CapTableEntry.Create(Guid.NewGuid(), CapTablePartnerType.Ativo, 50, now);

        entry.RemoveQuotas(50, now);
        Assert.Equal(0, entry.Quotas);

        var ex = Assert.Throws<DomainException>(() => entry.RemoveQuotas(1, now));
        Assert.Equal("captable.insufficient_quotas", ex.Code);
    }
}
