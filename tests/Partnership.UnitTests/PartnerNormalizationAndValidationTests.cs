using Partnership.Api.Contracts;
using Partnership.Api.Endpoints;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class PartnerNormalizationAndValidationTests
{
    [Theory]
    [InlineData("12.345.678/0001-99", "12345678000199")]
    [InlineData("  AB-123.456  ", "AB123456")]
    [InlineData("   ", "")]
    [InlineData(null, "")]
    public void NormalizeTaxId_ShouldStripNonAlphanumericCharacters(string? input, string expected)
    {
        TaxId.Normalize(input).ShouldBe(expected);
    }

    [Fact]
    public void ValidateCreate_ShouldPass_ForValidRequest()
    {
        var request = new CreatePartnerRequest(
            Name: "Acme Logistics Ltd.",
            TaxId: "12.345.678/0001-99",
            Email: " onboarding@acmelogistics.com ",
            Tier: PartnerTier.Silver,
            Status: PartnerStatus.Active);

        var errors = PartnerRequestValidator.ValidateCreate(request);

        errors.ShouldBeEmpty();
    }

    [Fact]
    public void ValidateCreate_ShouldReturnErrors_ForInvalidFields()
    {
        var request = new CreatePartnerRequest(
            Name: "   ",
            TaxId: "---///",
            Email: "not-an-email",
            Tier: (PartnerTier)999,
            Status: (PartnerStatus)999);

        var errors = PartnerRequestValidator.ValidateCreate(request);

        errors.Keys.ShouldContain("name");
        errors.Keys.ShouldContain("taxId");
        errors.Keys.ShouldContain("email");
        errors.Keys.ShouldContain("tier");
        errors.Keys.ShouldContain("status");
    }

    [Fact]
    public void ValidateListQuery_ShouldApplyDefaults_AndParseEnumsCaseInsensitively()
    {
        var (query, errors) = PartnerRequestValidator.ValidateListQuery(
            search: " acme ",
            tier: "gold",
            status: "active",
            page: null,
            pageSize: null);

        errors.ShouldBeEmpty();
        query.ShouldNotBeNull();
        query.Search.ShouldBe("acme");
        query.Tier.ShouldBe(PartnerTier.Gold);
        query.Status.ShouldBe(PartnerStatus.Active);
        query.Page.ShouldBe(1);
        query.PageSize.ShouldBe(20);
    }

    [Fact]
    public void ValidateListQuery_ShouldRejectInvalidPaginationAndEnums()
    {
        var (query, errors) = PartnerRequestValidator.ValidateListQuery(
            search: null,
            tier: "Platinum",
            status: "Archived",
            page: 0,
            pageSize: 101);

        query.ShouldBeNull();
        errors.Keys.ShouldContain("page");
        errors.Keys.ShouldContain("pageSize");
        errors.Keys.ShouldContain("tier");
        errors.Keys.ShouldContain("status");
    }

    [Theory]
    [InlineData(0, 20, 0)]
    [InlineData(1, 20, 1)]
    [InlineData(42, 20, 3)]
    public void PagedResponse_Create_ShouldComputeTotalPagesAccurately(
        int totalCount,
        int pageSize,
        int expectedTotalPages)
    {
        var response = PagedResponse<string>.Create([], page: 1, pageSize: pageSize, totalCount: totalCount);

        response.TotalPages.ShouldBe(expectedTotalPages);
        response.TotalCount.ShouldBe(totalCount);
    }
}
