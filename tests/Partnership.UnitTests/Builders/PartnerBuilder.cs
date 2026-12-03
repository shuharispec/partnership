using Partnership.Api.Contracts;
using Partnership.Api.Domain;

namespace Partnership.UnitTests.Builders;

public sealed class PartnerBuilder
{
    private Guid _id = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private string _name = "Acme Logistics Ltd.";
    private string _taxId = "12.345.678/0001-99";
    private string _email = "onboarding@acmelogistics.com";
    private PartnerTier _tier = PartnerTier.Silver;
    private PartnerStatus? _status = PartnerStatus.Active;
    private DateTimeOffset _createdAt = new(2026, 1, 15, 10, 0, 0, TimeSpan.Zero);
    private DateTimeOffset _updatedAt = new(2026, 1, 15, 10, 0, 0, TimeSpan.Zero);
    private DateTimeOffset? _deletedAt;

    public static PartnerBuilder Default() => new();

    public PartnerBuilder WithId(Guid id)
    {
        _id = id;
        return this;
    }

    public PartnerBuilder WithName(string name)
    {
        _name = name;
        return this;
    }

    public PartnerBuilder WithTaxId(string taxId)
    {
        _taxId = taxId;
        return this;
    }

    public PartnerBuilder WithEmail(string email)
    {
        _email = email;
        return this;
    }

    public PartnerBuilder WithTier(PartnerTier tier)
    {
        _tier = tier;
        return this;
    }

    public PartnerBuilder WithStatus(PartnerStatus? status)
    {
        _status = status;
        return this;
    }

    public PartnerBuilder WithTimestamps(DateTimeOffset createdAt, DateTimeOffset updatedAt)
    {
        _createdAt = createdAt;
        _updatedAt = updatedAt;
        return this;
    }

    public PartnerBuilder WithDeletedAt(DateTimeOffset? deletedAt)
    {
        _deletedAt = deletedAt;
        return this;
    }

    public Partner Build() => new()
    {
        Id = _id,
        Name = _name.Trim(),
        TaxId = Partner.NormalizeTaxId(_taxId),
        Email = Partner.NormalizeEmail(_email),
        Tier = _tier,
        Status = _status ?? PartnerStatus.Pending,
        CreatedAt = _createdAt,
        UpdatedAt = _updatedAt,
        DeletedAt = _deletedAt
    };

    public CreatePartnerRequest BuildCreateRequest() => new(
        Name: _name,
        TaxId: _taxId,
        Email: _email,
        Tier: _tier,
        Status: _status);

    public UpdatePartnerRequest BuildUpdateRequest() => new(
        Name: _name,
        TaxId: _taxId,
        Email: _email,
        Tier: _tier,
        Status: _status ?? PartnerStatus.Active);

    public PartnerResponse BuildResponse() => PartnerResponse.FromEntity(Build());
}
