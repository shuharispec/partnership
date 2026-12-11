using NSubstitute;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Ports;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Common;
using Partnership.Domain.Partners;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class AdhesionRequestTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 18, 0, 0, TimeSpan.Zero);

    private static Campaign CreateCampaign(CampaignStatus status = CampaignStatus.Active, long quotas = 10_000)
        => Campaign.Create(
            "2026 H2 Expansion",
            new DateOnly(2026, 7, 1),
            new DateOnly(2026, 12, 31),
            quotas,
            42.50m,
            36,
            12,
            Now,
            status);

    [Fact]
    public void Create_OnActiveCampaign_ComputesTotalAndSetsPending()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var partnerId = Guid.NewGuid();

        var adhesion = AdhesionRequest.Create(campaign, partnerId, "Ana Paula", 200, Now);

        Assert.Equal(campaign.Id, adhesion.CampaignId);
        Assert.Equal(partnerId, adhesion.PartnerId);
        Assert.Equal(200, adhesion.RequestedQuotas);
        Assert.Equal(42.50m, adhesion.UnitPrice);
        Assert.Equal(8_500.00m, adhesion.TotalAmount);
        Assert.Equal(AdhesionStatus.Pending, adhesion.Status);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Closed)]
    public void Create_OnNonActiveCampaign_ThrowsDomainException(CampaignStatus status)
    {
        var campaign = CreateCampaign(status);

        var ex = Assert.Throws<DomainException>(() =>
            AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 100, Now));

        Assert.Equal("adhesion.campaign_not_active", ex.Code);
    }

    [Fact]
    public void Create_WhenExceedingRemainingQuotas_ThrowsDomainException()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 500);

        var ex = Assert.Throws<DomainException>(() =>
            AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 501, Now));

        Assert.Equal("adhesion.exceeds_remaining_quotas", ex.Code);
    }

    [Fact]
    public async Task SubmitAdhesionCommandHandler_WhenPendingExists_ThrowsDuplicateException()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var partner = Partner.Create(Guid.NewGuid(), PartnerTier.Gold, Now, PartnerStatus.Active);
        var existing = AdhesionRequest.Create(campaign, partner.Id, "Ana Paula", 100, Now);

        var campaignRepo = new FakeCampaignRepository(campaign);
        var adhesionRepo = new FakeAdhesionRepository(existing);
        var partnerRepo = Substitute.For<IPartnerRepository>();
        partnerRepo.GetByIdAsync(partner.Id, Arg.Any<CancellationToken>()).Returns(partner);

        var handler = new SubmitAdhesionCommandHandler(campaignRepo, adhesionRepo, partnerRepo, TimeProvider.System);

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            handler.HandleAsync(new SubmitAdhesionCommand(campaign.Id, partner.Id, "Ana Paula", 200)));

        Assert.Equal("adhesion.duplicate_pending", ex.Code);
    }

    [Theory]
    [InlineData(PartnerStatus.Pending)]
    [InlineData(PartnerStatus.Suspended)]
    public async Task SubmitAdhesionCommandHandler_WhenPartnerIsNotActive_ThrowsPartnerNotActive(PartnerStatus status)
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var partner = Partner.Create(Guid.NewGuid(), PartnerTier.Silver, Now, status);

        var campaignRepo = new FakeCampaignRepository(campaign);
        var adhesionRepo = new FakeAdhesionRepository(null);
        var partnerRepo = Substitute.For<IPartnerRepository>();
        partnerRepo.GetByIdAsync(partner.Id, Arg.Any<CancellationToken>()).Returns(partner);

        var handler = new SubmitAdhesionCommandHandler(campaignRepo, adhesionRepo, partnerRepo, TimeProvider.System);

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            handler.HandleAsync(new SubmitAdhesionCommand(campaign.Id, partner.Id, "Ana Paula", 100)));

        Assert.Equal("adhesion.partner_not_active", ex.Code);
    }

    [Fact]
    public void Approve_OnPendingRequest_SetsApprovedAndClearsRejectionReason()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 200, Now);
        var later = Now.AddHours(2);

        adhesion.Approve(later);

        Assert.Equal(AdhesionStatus.Approved, adhesion.Status);
        Assert.Null(adhesion.RejectionReason);
        Assert.Equal(later, adhesion.UpdatedAt);
    }

    [Fact]
    public void Approve_OnAlreadyApprovedRequest_ThrowsNotPending()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 200, Now);
        adhesion.Approve(Now.AddMinutes(10));

        var ex = Assert.Throws<DomainException>(() => adhesion.Approve(Now.AddMinutes(20)));
        Assert.Equal("adhesion.not_pending", ex.Code);
    }

    [Fact]
    public void Reject_WithValidReason_SetsRejectedAndTrimsReason()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 200, Now);
        var later = Now.AddHours(1);

        adhesion.Reject("  Missing compliance docs  ", later);

        Assert.Equal(AdhesionStatus.Rejected, adhesion.Status);
        Assert.Equal("Missing compliance docs", adhesion.RejectionReason);
        Assert.Equal(later, adhesion.UpdatedAt);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("ab")]
    public void Reject_WithMissingOrShortReason_ThrowsDomainException(string? reason)
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 200, Now);

        var ex = Assert.Throws<DomainException>(() => adhesion.Reject(reason, Now.AddMinutes(5)));
        Assert.Equal("adhesion.rejection_reason_required", ex.Code);
    }

    [Fact]
    public void Reject_WithTooLongReason_ThrowsDomainException()
    {
        var campaign = CreateCampaign(CampaignStatus.Active, 5_000);
        var adhesion = AdhesionRequest.Create(campaign, Guid.NewGuid(), "Ana Paula", 200, Now);
        var longReason = new string('x', AdhesionRequest.MaxRejectionReasonLength + 1);

        var ex = Assert.Throws<DomainException>(() => adhesion.Reject(longReason, Now.AddMinutes(5)));
        Assert.Equal("adhesion.rejection_reason_too_long", ex.Code);
    }

    private sealed class FakeCampaignRepository(Campaign? campaign) : ICampaignRepository
    {
        public Task<Campaign?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(campaign is not null && campaign.Id == id ? campaign : null);

        public Task AddAsync(Campaign c, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task<long> GetAvailableTreasuryQuotasAsync(
            Guid? excludeCampaignId = null,
            CancellationToken cancellationToken = default)
            => Task.FromResult(50_000L);

        public Task<IReadOnlyList<Partnership.Application.Campaigns.CampaignBoundLotDto>> ReplaceLotBindingsAsync(
            Guid campaignId,
            long totalQuotas,
            IReadOnlyList<Partnership.Application.Campaigns.CampaignLotAllocationInput>? lotAllocations,
            DateTimeOffset utcNow,
            CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Partnership.Application.Campaigns.CampaignBoundLotDto>>([]);

        public Task ValidateBoundLotsForPublishAsync(Guid campaignId, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task<IReadOnlyList<Partnership.Application.Campaigns.CampaignBoundLotDto>> GetBoundLotsAsync(
            Guid campaignId,
            CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Partnership.Application.Campaigns.CampaignBoundLotDto>>([]);

        public Task<IReadOnlyList<SettledLotSlice>> SettleAdhesionLotsAsync(
            Guid campaignId,
            Guid partnerId,
            long quantity,
            decimal unitPrice,
            string campaignName,
            DateTimeOffset utcNow,
            CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<SettledLotSlice>>([]);
    }

    private sealed class FakeAdhesionRepository(AdhesionRequest? pending) : IAdhesionRepository
    {
        public Task<AdhesionRequest?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(pending is not null && pending.Id == id ? pending : null);

        public Task<AdhesionRequest?> GetPendingByCampaignAndPartnerAsync(
            Guid campaignId,
            Guid partnerId,
            CancellationToken cancellationToken = default)
            => Task.FromResult(pending);

        public Task AddAsync(AdhesionRequest request, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task AddOrUpdateCapTableQuotasAsync(
            Guid partnerId,
            long quotas,
            DateTimeOffset utcNow,
            CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task SaveChangesAsync(CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task<CampaignDetailDto?> GetCampaignDetailAsync(
            Guid campaignId,
            Guid? partnerId,
            CancellationToken cancellationToken = default)
            => Task.FromResult<CampaignDetailDto?>(null);

        public Task<AdhesionQueueSummaryDto> GetQueueAsync(
            string? status,
            Guid? campaignId,
            string? search,
            CancellationToken cancellationToken = default)
            => Task.FromResult(new AdhesionQueueSummaryDto(0, 0, 0, 0, 0m, []));
    }
}
