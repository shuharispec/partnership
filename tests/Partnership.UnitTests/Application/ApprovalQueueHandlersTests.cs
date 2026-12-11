using NSubstitute;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Campaigns.Queries.GetAdhesions;
using Partnership.Application.CapTable.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class ApprovalQueueHandlersTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 9, 18, 0, 0, TimeSpan.Zero);

    private static Campaign CreateCampaign(CampaignStatus status = CampaignStatus.Active, long quotas = 10_000)
        => Campaign.Create(
            "Partnership Expansion 2026",
            new DateOnly(2026, 7, 1),
            new DateOnly(2026, 12, 31),
            quotas,
            150m,
            36,
            12,
            Now,
            status);

    [Fact]
    public async Task ApproveAdhesionCommandHandler_HappyPath_DebitsCampaignUpdatesCapTableAndSaves()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 10_000);
        var partnerId = Guid.NewGuid();
        var adhesion = AdhesionRequest.Create(campaign, partnerId, "Ana Clara", 1_000, Now);

        var adhesionRepo = Substitute.For<IAdhesionRepository>();
        adhesionRepo.GetByIdAsync(adhesion.Id, Arg.Any<CancellationToken>()).Returns(adhesion);
        var campaignRepo = Substitute.For<ICampaignRepository>();
        campaignRepo.GetByIdAsync(campaign.Id, Arg.Any<CancellationToken>()).Returns(campaign);
        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        ledgerRepo.GetCurrentTotalAuthorizedAsync(Arg.Any<CancellationToken>()).Returns(100_000L);
        ledgerRepo.GetCurrentDistributedQuotasAsync(Arg.Any<CancellationToken>()).Returns(20_000L);
        ledgerRepo.ResolveActorDisplayNameAsync(Arg.Any<Guid?>(), Arg.Any<string?>(), Arg.Any<CancellationToken>())
            .Returns("Admin Approver");

        var handler = new ApproveAdhesionCommandHandler(adhesionRepo, campaignRepo, ledgerRepo, TimeProvider.System);
        var result = await handler.HandleAsync(new ApproveAdhesionCommand(adhesion.Id), CancellationToken.None);

        result.ShouldNotBeNull();
        result!.Status.ShouldBe("Approved");
        result.CampaignRemainingQuotas.ShouldBe(9_000);
        campaign.RemainingQuotas.ShouldBe(9_000);
        adhesion.Status.ShouldBe(AdhesionStatus.Approved);

        await adhesionRepo.Received(1).AddOrUpdateCapTableQuotasAsync(
            partnerId,
            1_000,
            Arg.Any<DateTimeOffset>(),
            Arg.Any<CancellationToken>());
        await ledgerRepo.Received(1).AddAsync(
            Arg.Is<CapTableLedgerEntry>(e =>
                e.EventType == CapTableLedgerEventType.AdhesionAllocation &&
                e.PartnerId == partnerId &&
                e.ReferenceId == adhesion.Id &&
                e.Quantity == 1_000 &&
                e.InTreasuryAfter == 79_000 &&
                e.DistributedAfter == 21_000),
            Arg.Any<CancellationToken>());
        await adhesionRepo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ApproveAdhesionCommandHandler_WhenInsufficientBalance_ThrowsAndDoesNotPersist()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 10_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Camila", 6_000, Now);
        campaign.ReserveQuotas(6_000, Now.AddMinutes(5)); // 4,000 remaining now

        var adhesionRepo = Substitute.For<IAdhesionRepository>();
        adhesionRepo.GetByIdAsync(adhesion.Id, Arg.Any<CancellationToken>()).Returns(adhesion);
        var campaignRepo = Substitute.For<ICampaignRepository>();
        campaignRepo.GetByIdAsync(campaign.Id, Arg.Any<CancellationToken>()).Returns(campaign);

        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var handler = new ApproveAdhesionCommandHandler(adhesionRepo, campaignRepo, ledgerRepo, TimeProvider.System);

        var ex = await Should.ThrowAsync<DomainException>(() =>
            handler.HandleAsync(new ApproveAdhesionCommand(adhesion.Id), CancellationToken.None));

        ex.Code.ShouldBe("campaign.insufficient_quotas");
        adhesion.Status.ShouldBe(AdhesionStatus.Pending);
        campaign.RemainingQuotas.ShouldBe(4_000);
        await ledgerRepo.DidNotReceive().AddAsync(Arg.Any<CapTableLedgerEntry>(), Arg.Any<CancellationToken>());
        await adhesionRepo.DidNotReceive().AddOrUpdateCapTableQuotasAsync(
            Arg.Any<Guid>(),
            Arg.Any<long>(),
            Arg.Any<DateTimeOffset>(),
            Arg.Any<CancellationToken>());
        await adhesionRepo.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ApproveAdhesionCommandHandler_WhenCampaignIsClosed_ThrowsNotActive()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Diego", 500, Now);
        campaign.Close(Now.AddHours(1));

        var adhesionRepo = Substitute.For<IAdhesionRepository>();
        adhesionRepo.GetByIdAsync(adhesion.Id, Arg.Any<CancellationToken>()).Returns(adhesion);
        var campaignRepo = Substitute.For<ICampaignRepository>();
        campaignRepo.GetByIdAsync(campaign.Id, Arg.Any<CancellationToken>()).Returns(campaign);

        var ledgerRepo = Substitute.For<ICapTableLedgerRepository>();
        var handler = new ApproveAdhesionCommandHandler(adhesionRepo, campaignRepo, ledgerRepo, TimeProvider.System);

        var ex = await Should.ThrowAsync<DomainException>(() =>
            handler.HandleAsync(new ApproveAdhesionCommand(adhesion.Id), CancellationToken.None));

        ex.Code.ShouldBe("campaign.not_active");
        adhesion.Status.ShouldBe(AdhesionStatus.Pending);
        await ledgerRepo.DidNotReceive().AddAsync(Arg.Any<CapTableLedgerEntry>(), Arg.Any<CancellationToken>());
        await adhesionRepo.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task RejectAdhesionCommandHandler_OnClosedCampaign_SucceedsWithoutTouchingCapTableOrBalance()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Diego", 500, Now);
        campaign.Close(Now.AddHours(1));

        var adhesionRepo = Substitute.For<IAdhesionRepository>();
        adhesionRepo.GetByIdAsync(adhesion.Id, Arg.Any<CancellationToken>()).Returns(adhesion);
        var campaignRepo = Substitute.For<ICampaignRepository>();
        campaignRepo.GetByIdAsync(campaign.Id, Arg.Any<CancellationToken>()).Returns(campaign);

        var handler = new RejectAdhesionCommandHandler(adhesionRepo, campaignRepo, TimeProvider.System);
        var result = await handler.HandleAsync(
            new RejectAdhesionCommand(adhesion.Id, "Campaign closed before committee approval."),
            CancellationToken.None);

        result.ShouldNotBeNull();
        result!.Status.ShouldBe("Rejected");
        result.RejectionReason.ShouldBe("Campaign closed before committee approval.");
        campaign.RemainingQuotas.ShouldBe(5_000);

        await adhesionRepo.DidNotReceive().AddOrUpdateCapTableQuotasAsync(
            Arg.Any<Guid>(),
            Arg.Any<long>(),
            Arg.Any<DateTimeOffset>(),
            Arg.Any<CancellationToken>());
        await adhesionRepo.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task RejectAdhesionCommandValidator_RejectsEmptyAndShortReasons()
    {
        var validator = new RejectAdhesionCommandValidator();

        (await validator.ValidateAsync(new RejectAdhesionCommand(Guid.NewGuid(), ""))).IsValid.ShouldBeFalse();
        (await validator.ValidateAsync(new RejectAdhesionCommand(Guid.NewGuid(), "no"))).IsValid.ShouldBeFalse();
        (await validator.ValidateAsync(new RejectAdhesionCommand(Guid.NewGuid(), "Valid rejection reason"))).IsValid.ShouldBeTrue();
    }

    [Fact]
    public async Task GetAdhesionsQueryHandler_ForwardsFiltersToRepository()
    {
        var campaignId = Guid.NewGuid();
        var expected = new AdhesionQueueSummaryDto(1, 0, 0, 1_000, 150_000m, []);
        var adhesionRepo = Substitute.For<IAdhesionRepository>();
        adhesionRepo.GetQueueAsync("Pending", campaignId, "Ana", Arg.Any<CancellationToken>()).Returns(expected);

        var handler = new GetAdhesionsQueryHandler(adhesionRepo);
        var result = await handler.HandleAsync(new GetAdhesionsQuery("Pending", campaignId, "Ana"), CancellationToken.None);

        result.ShouldBe(expected);
    }
}
