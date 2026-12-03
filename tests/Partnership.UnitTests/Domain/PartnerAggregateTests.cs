using Partnership.Domain.Common;
using Partnership.Domain.Partners;
using Partnership.Domain.Partners.Events;
using Partnership.Domain.ValueObjects;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class PartnerAggregateTests
{
    private static readonly DateTimeOffset BaseTime = new(2026, 12, 3, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_ShouldInitializeStateAndRaisePartnerCreatedEvent()
    {
        var taxId = TaxId.Create("12.345.678/0001-99");
        var email = Email.Create("Ops@Acme.com");

        var partner = Partner.Create("  Acme Corp  ", taxId, email, PartnerTier.Silver, BaseTime);

        partner.Id.ShouldNotBe(Guid.Empty);
        partner.Name.ShouldBe("Acme Corp");
        partner.TaxId.ShouldBe(taxId);
        partner.Email.ShouldBe(email);
        partner.Tier.ShouldBe(PartnerTier.Silver);
        partner.Status.ShouldBe(PartnerStatus.Pending);
        partner.CreatedAt.ShouldBe(BaseTime);
        partner.UpdatedAt.ShouldBe(BaseTime);
        partner.IsDeleted.ShouldBeFalse();

        var createdEvent = partner.DomainEvents.ShouldHaveSingleItem().ShouldBeOfType<PartnerCreatedDomainEvent>();
        createdEvent.PartnerId.ShouldBe(partner.Id);
        createdEvent.TaxId.ShouldBe("12345678000199");
        createdEvent.Email.ShouldBe("ops@acme.com");
        createdEvent.Tier.ShouldBe(PartnerTier.Silver);
        createdEvent.Status.ShouldBe(PartnerStatus.Pending);
        createdEvent.OccurredAt.ShouldBe(BaseTime);
    }

    [Fact]
    public void Create_ShouldThrowDomainException_WhenNameIsEmptyOrTooLong()
    {
        var taxId = TaxId.Create("12345678000199");
        var email = Email.Create("ops@acme.com");

        Should.Throw<DomainException>(() => Partner.Create("   ", taxId, email, PartnerTier.Bronze, BaseTime))
            .Code.ShouldBe("partner.name_required");

        var tooLongName = new string('A', Partner.MaxNameLength + 1);
        Should.Throw<DomainException>(() => Partner.Create(tooLongName, taxId, email, PartnerTier.Bronze, BaseTime))
            .Code.ShouldBe("partner.name_too_long");
    }

    [Fact]
    public void ChangeTier_ShouldRaiseEventOnlyWhenTierActuallyChanges()
    {
        var partner = CreateValidPartner(tier: PartnerTier.Bronze);
        partner.ClearDomainEvents();

        var later = BaseTime.AddHours(1);
        partner.ChangeTier(PartnerTier.Bronze, later);
        partner.DomainEvents.ShouldBeEmpty();
        partner.UpdatedAt.ShouldBe(BaseTime);

        partner.ChangeTier(PartnerTier.Gold, later);
        partner.Tier.ShouldBe(PartnerTier.Gold);
        partner.UpdatedAt.ShouldBe(later);

        var tierEvent = partner.DomainEvents.ShouldHaveSingleItem().ShouldBeOfType<PartnerTierChangedDomainEvent>();
        tierEvent.PreviousTier.ShouldBe(PartnerTier.Bronze);
        tierEvent.NewTier.ShouldBe(PartnerTier.Gold);
        tierEvent.OccurredAt.ShouldBe(later);
    }

    [Fact]
    public void ChangeStatus_ShouldEnforceLifecycleTransitionsAndRaiseEvent()
    {
        var partner = CreateValidPartner(status: PartnerStatus.Pending);
        partner.ClearDomainEvents();

        var activatedAt = BaseTime.AddMinutes(30);
        partner.ChangeStatus(PartnerStatus.Active, activatedAt);
        partner.Status.ShouldBe(PartnerStatus.Active);

        var statusEvent = partner.DomainEvents.ShouldHaveSingleItem().ShouldBeOfType<PartnerStatusChangedDomainEvent>();
        statusEvent.PreviousStatus.ShouldBe(PartnerStatus.Pending);
        statusEvent.NewStatus.ShouldBe(PartnerStatus.Active);

        var ex = Should.Throw<DomainException>(() => partner.ChangeStatus(PartnerStatus.Pending, activatedAt.AddMinutes(5)));
        ex.Code.ShouldBe("partner.invalid_status_transition");
    }

    [Fact]
    public void SoftDelete_ShouldMarkDeletedAndBlockSubsequentMutations()
    {
        var partner = CreateValidPartner();
        var deletedAt = BaseTime.AddDays(1);

        partner.SoftDelete(deletedAt);

        partner.IsDeleted.ShouldBeTrue();
        partner.DeletedAt.ShouldBe(deletedAt);
        partner.UpdatedAt.ShouldBe(deletedAt);

        Should.Throw<DomainException>(() => partner.ChangeTier(PartnerTier.Gold, deletedAt.AddMinutes(1)))
            .Code.ShouldBe("partner.already_deleted");
        Should.Throw<DomainException>(() => partner.SoftDelete(deletedAt.AddMinutes(2)))
            .Code.ShouldBe("partner.already_deleted");
    }

    private static Partner CreateValidPartner(
        PartnerTier tier = PartnerTier.Silver,
        PartnerStatus status = PartnerStatus.Pending)
    {
        return Partner.Create(
            name: "Acme Logistics",
            taxId: TaxId.Create("12345678000199"),
            email: Email.Create("ops@acme.com"),
            tier: tier,
            utcNow: BaseTime,
            status: status);
    }
}
