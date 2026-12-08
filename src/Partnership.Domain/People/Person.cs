using Partnership.Domain.Common;
using Partnership.Domain.ValueObjects;

namespace Partnership.Domain.People;

public sealed class Person : Entity
{
    public const int MaxNameLength = 200;

    public string Name { get; private set; } = string.Empty;
    public TaxId TaxId { get; private set; } = null!;
    public Email Email { get; private set; } = null!;
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public DateTimeOffset? DeletedAt { get; private set; }
    public bool IsDeleted => DeletedAt.HasValue;

    private Person()
    {
    }

    private Person(
        Guid id,
        string name,
        TaxId taxId,
        Email email,
        DateTimeOffset utcNow)
    {
        Id = id;
        Name = name;
        TaxId = taxId;
        Email = email;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    public static Person Create(
        string? name,
        TaxId taxId,
        Email email,
        DateTimeOffset utcNow,
        Guid? id = null)
    {
        var validatedName = ValidateName(name);
        ArgumentNullException.ThrowIfNull(taxId);
        ArgumentNullException.ThrowIfNull(email);

        var personId = id ?? Guid.NewGuid();
        if (personId == Guid.Empty)
        {
            throw new DomainException("person.id_empty", "Person Id must not be empty.");
        }

        return new Person(personId, validatedName, taxId, email, utcNow);
    }

    public void UpdateDetails(string? name, TaxId taxId, Email email, DateTimeOffset utcNow)
    {
        if (IsDeleted)
        {
            throw new DomainException("person.already_deleted", "Cannot modify a deleted person.");
        }

        var validatedName = ValidateName(name);
        ArgumentNullException.ThrowIfNull(taxId);
        ArgumentNullException.ThrowIfNull(email);

        Name = validatedName;
        TaxId = taxId;
        Email = email;
        UpdatedAt = utcNow;
    }

    public void SoftDelete(DateTimeOffset utcNow)
    {
        if (IsDeleted)
        {
            throw new DomainException("person.already_deleted", "Cannot modify a deleted person.");
        }

        DeletedAt = utcNow;
        UpdatedAt = utcNow;
    }

    private static string ValidateName(string? rawName)
    {
        var trimmed = rawName?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            throw new DomainException("person.name_required", "Name is required.");
        }

        if (trimmed.Length > MaxNameLength)
        {
            throw new DomainException(
                "person.name_too_long",
                $"Name must not exceed {MaxNameLength} characters.");
        }

        return trimmed;
    }
}
