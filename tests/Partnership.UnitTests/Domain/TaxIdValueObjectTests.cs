using Partnership.Domain.Common;
using Partnership.Domain.ValueObjects;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class TaxIdValueObjectTests
{
    [Theory]
    [InlineData("12.345.678/0001-99", "12345678000199")]
    [InlineData("  AB-123.456  ", "AB123456")]
    public void Create_ShouldNormalizeAlphanumericValue(string raw, string expected)
    {
        var taxId = TaxId.Create(raw);

        taxId.Value.ShouldBe(expected);
        taxId.ToString().ShouldBe(expected);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("---///")]
    public void Create_ShouldThrowDomainException_WhenEmptyOrNonAlphanumeric(string? raw)
    {
        var ex = Should.Throw<DomainException>(() => TaxId.Create(raw));

        ex.Code.ShouldBe("tax_id.required");
    }

    [Fact]
    public void Create_ShouldThrowDomainException_WhenExceedingMaxLength()
    {
        var tooLong = new string('9', TaxId.MaxLength + 1);

        var ex = Should.Throw<DomainException>(() => TaxId.Create(tooLong));

        ex.Code.ShouldBe("tax_id.too_long");
    }

    [Fact]
    public void Equality_ShouldBeBasedOnNormalizedValue()
    {
        var formatted = TaxId.Create("12.345.678/0001-99");
        var plain = TaxId.Create("12345678000199");

        formatted.ShouldBe(plain);
        TaxId.TryCreate("---", out var invalid).ShouldBeFalse();
        invalid.ShouldBeNull();
    }
}
