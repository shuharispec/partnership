using Partnership.Domain.Common;
using Partnership.Domain.ValueObjects;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class EmailValueObjectTests
{
    [Fact]
    public void Create_ShouldTrimAndLowercaseValidEmail()
    {
        var email = Email.Create("  Onboarding@AcmeLogistics.com  ");

        email.Value.ShouldBe("onboarding@acmelogistics.com");
        email.NormalizedValue.ShouldBe("onboarding@acmelogistics.com");
        email.ToString().ShouldBe("onboarding@acmelogistics.com");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_ShouldThrowDomainException_WhenEmpty(string? raw)
    {
        var ex = Should.Throw<DomainException>(() => Email.Create(raw));

        ex.Code.ShouldBe("email.required");
    }

    [Theory]
    [InlineData("not-an-email")]
    [InlineData("user@localhost")]
    [InlineData("has space@acme.com")]
    [InlineData("@acme.com")]
    public void Create_ShouldThrowDomainException_WhenInvalidFormat(string raw)
    {
        var ex = Should.Throw<DomainException>(() => Email.Create(raw));

        ex.Code.ShouldBe("email.invalid");
    }

    [Fact]
    public void Equality_ShouldBeCaseInsensitive()
    {
        var upper = Email.Create("OPS@ACME.COM");
        var lower = Email.Create("ops@acme.com");

        upper.ShouldBe(lower);
        upper.GetHashCode().ShouldBe(lower.GetHashCode());
        Email.TryCreate("invalid", out var invalid).ShouldBeFalse();
        invalid.ShouldBeNull();
    }
}
