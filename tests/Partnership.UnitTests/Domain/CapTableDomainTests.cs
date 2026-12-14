using Partnership.Domain.CapTable;
using Partnership.Domain.Common;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class CapTableDomainTests
{
    [Fact]
    public void CompanyEquity_Create_WithPositiveTotal_ShouldSucceed()
    {
        var now = DateTimeOffset.UtcNow;

        var equity = CompanyEquity.Create(100_000, now);

        equity.TotalAuthorized.ShouldBe(100_000);
        equity.UpdatedAt.ShouldBe(now);
        equity.Id.ShouldNotBe(Guid.Empty);
    }

    [Fact]
    public void CompanyEquity_Create_WithZeroTotal_ShouldSucceed()
    {
        var now = DateTimeOffset.UtcNow;

        var equity = CompanyEquity.Create(0, now);

        equity.TotalAuthorized.ShouldBe(0);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(-500)]
    public void CompanyEquity_Create_WithNegativeTotal_ShouldThrowDomainException(long invalidTotal)
    {
        var ex = Should.Throw<DomainException>(() =>
            CompanyEquity.Create(invalidTotal, DateTimeOffset.UtcNow));

        ex.Code.ShouldBe("equity.invalid_total");
    }

    [Fact]
    public void CompanyEquity_ApplyDelta_ShouldUpdateTotalOrThrowIfNegative()
    {
        var now = DateTimeOffset.UtcNow;
        var equity = CompanyEquity.Create(100, now);

        equity.ApplyDelta(-100, now.AddMinutes(1));
        equity.TotalAuthorized.ShouldBe(0);

        var ex = Should.Throw<DomainException>(() => equity.ApplyDelta(-1, now.AddMinutes(2)));
        ex.Code.ShouldBe("equity.invalid_total");
    }

    [Fact]
    public void CapTableEntry_Create_WithValidInput_ShouldSucceed()
    {
        var partnerId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var entry = CapTableEntry.Create(partnerId, CapTablePartnerType.Ativo, 25_000, now);

        entry.PartnerId.ShouldBe(partnerId);
        entry.PartnerType.ShouldBe(CapTablePartnerType.Ativo);
        entry.Quotas.ShouldBe(25_000);
        entry.UpdatedAt.ShouldBe(now);
    }

    [Fact]
    public void CapTableEntry_Create_WithEmptyPartnerId_ShouldThrowDomainException()
    {
        var ex = Should.Throw<DomainException>(() =>
            CapTableEntry.Create(Guid.Empty, CapTablePartnerType.Eletivo, 1_000, DateTimeOffset.UtcNow));

        ex.Code.ShouldBe("captable.partner_empty");
    }

    [Fact]
    public void CapTableEntry_Create_WithNegativeQuotas_ShouldThrowDomainException()
    {
        var ex = Should.Throw<DomainException>(() =>
            CapTableEntry.Create(Guid.NewGuid(), CapTablePartnerType.Eletivo, -10, DateTimeOffset.UtcNow));

        ex.Code.ShouldBe("captable.negative_quotas");
    }

    [Fact]
    public void CapTableEntry_AddQuotas_WithPositiveDelta_ShouldIncrementAndUpdateTimestamp()
    {
        var t0 = DateTimeOffset.UtcNow.AddDays(-1);
        var t1 = DateTimeOffset.UtcNow;
        var entry = CapTableEntry.Create(Guid.NewGuid(), CapTablePartnerType.Eletivo, 10_000, t0);

        entry.AddQuotas(5_000, t1);

        entry.Quotas.ShouldBe(15_000);
        entry.UpdatedAt.ShouldBe(t1);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-100)]
    public void CapTableEntry_AddQuotas_WithNonPositiveDelta_ShouldThrowDomainException(long delta)
    {
        var entry = CapTableEntry.Create(Guid.NewGuid(), CapTablePartnerType.Ativo, 10_000, DateTimeOffset.UtcNow);

        var ex = Should.Throw<DomainException>(() =>
            entry.AddQuotas(delta, DateTimeOffset.UtcNow));

        ex.Code.ShouldBe("captable.invalid_delta");
    }
}
