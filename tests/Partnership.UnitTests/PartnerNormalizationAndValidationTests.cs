using Partnership.Api.Contracts;
using Partnership.Application.Common.Validation;
using Partnership.Application.Partners.Commands.CreatePartner;
using Partnership.Application.Partners.Queries.GetPartners;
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
    public void CreatePartnerCommandValidator_ShouldPass_ForValidCommand()
    {
        var command = new CreatePartnerCommand(
            Name: "Acme Logistics Ltd.",
            TaxId: "12.345.678/0001-99",
            Email: " onboarding@acmelogistics.com ",
            Tier: PartnerTier.Silver,
            Status: PartnerStatus.Active);

        var result = new CreatePartnerCommandValidator().Validate(command);

        result.IsValid.ShouldBeTrue();
    }

    [Fact]
    public void CreatePartnerCommandValidator_ShouldReturnCamelCaseErrors_ForInvalidFields()
    {
        var command = new CreatePartnerCommand(
            Name: "   ",
            TaxId: "---///",
            Email: "not-an-email",
            Tier: (PartnerTier)999,
            Status: (PartnerStatus)999);

        var result = new CreatePartnerCommandValidator().Validate(command);
        var errors = result.ToErrorDictionary();

        result.IsValid.ShouldBeFalse();
        errors.Keys.ShouldContain("name");
        errors.Keys.ShouldContain("taxId");
        errors.Keys.ShouldContain("email");
        errors.Keys.ShouldContain("tier");
        errors.Keys.ShouldContain("status");
    }

    [Fact]
    public void GetPartnersQuery_ShouldApplyDefaults_AndParseEnumsCaseInsensitively()
    {
        var query = new GetPartnersQuery(
            Search: " acme ",
            Tier: "gold",
            Status: "active",
            Page: null,
            PageSize: null);

        var validation = new GetPartnersQueryValidator().Validate(query);
        var filter = query.ToFilter();

        validation.IsValid.ShouldBeTrue();
        filter.Search.ShouldBe("acme");
        filter.Tier.ShouldBe(PartnerTier.Gold);
        filter.Status.ShouldBe(PartnerStatus.Active);
        filter.Page.ShouldBe(1);
        filter.PageSize.ShouldBe(20);
    }

    [Fact]
    public void GetPartnersQueryValidator_ShouldRejectInvalidPaginationAndEnums()
    {
        var query = new GetPartnersQuery(
            Search: null,
            Tier: "Platinum",
            Status: "Archived",
            Page: 0,
            PageSize: 101);

        var result = new GetPartnersQueryValidator().Validate(query);
        var errors = result.ToErrorDictionary();

        result.IsValid.ShouldBeFalse();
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
