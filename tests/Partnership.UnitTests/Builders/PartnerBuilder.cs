using Partnership.Api.Contracts;
using Partnership.Application.Partners;
using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;

namespace Partnership.UnitTests.Builders;

public sealed class PartnerBuilder
{
    private Guid _id = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private Guid _userId = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private Guid _personId = Guid.Parse("33333333-3333-3333-3333-333333333333");
    private string _name = "Acme Logistics Ltd.";
    private string _taxId = "12.345.678/0001-99";
    private string _email = "onboarding@acmelogistics.com";
    private PartnerTier _tier = PartnerTier.Silver;
    private PartnerStatus? _status = PartnerStatus.Active;
    private DateTimeOffset _createdAt = new(2026, 1, 15, 10, 0, 0, TimeSpan.Zero);
    private DateTimeOffset? _deletedAt;

    public static PartnerBuilder Default() => new();

    public PartnerBuilder WithId(Guid id)
    {
        _id = id;
        return this;
    }

    public PartnerBuilder WithUserId(Guid userId)
    {
        _userId = userId;
        return this;
    }

    public PartnerBuilder WithPersonId(Guid personId)
    {
        _personId = personId;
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

    public PartnerBuilder WithCreatedAt(DateTimeOffset createdAt)
    {
        _createdAt = createdAt;
        return this;
    }

    public PartnerBuilder WithDeletedAt(DateTimeOffset? deletedAt)
    {
        _deletedAt = deletedAt;
        return this;
    }

    public Person BuildPerson()
    {
        var person = Person.Create(
            name: _name,
            taxId: TaxId.Create(_taxId),
            email: Email.Create(_email),
            utcNow: _createdAt,
            id: _personId);

        if (_deletedAt.HasValue)
        {
            person.SoftDelete(_deletedAt.Value);
        }

        return person;
    }

    public Partner Build()
    {
        var partner = Partner.Create(
            userId: _userId,
            tier: _tier,
            utcNow: _createdAt,
            status: _status ?? PartnerStatus.Pending,
            id: _id);

        if (_deletedAt.HasValue)
        {
            partner.SoftDelete(_deletedAt.Value);
        }

        return partner;
    }

    public PartnerDto BuildDto() => PartnerDto.FromEntities(Build(), BuildPerson());

    public CreatePartnerRequest BuildCreateRequest() => new(
        PersonId: _personId,
        Tier: _tier,
        Status: _status);

    public UpdatePartnerRequest BuildUpdateRequest() => new(
        Name: _name,
        TaxId: _taxId,
        Email: _email,
        Tier: _tier,
        Status: _status ?? PartnerStatus.Active);
}
