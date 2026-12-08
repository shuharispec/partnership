using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class PersonConfiguration : IEntityTypeConfiguration<Person>
{
    public void Configure(EntityTypeBuilder<Person> builder)
    {
        builder.ToTable("people");

        builder.HasKey(person => person.Id);

        builder.Ignore(person => person.DomainEvents);
        builder.Ignore(person => person.IsDeleted);

        builder.Property(person => person.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(person => person.Name)
            .HasColumnName("name")
            .HasMaxLength(Person.MaxNameLength)
            .IsRequired();

        builder.Property(person => person.TaxId)
            .HasColumnName("tax_id")
            .HasConversion(
                taxId => taxId.Value,
                value => TaxId.Create(value))
            .HasMaxLength(TaxId.MaxLength)
            .IsRequired();

        builder.Property(person => person.Email)
            .HasColumnName("email")
            .HasConversion(
                email => email.Value,
                value => Email.Create(value))
            .HasMaxLength(Email.MaxLength)
            .IsRequired();

        builder.Property(person => person.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(person => person.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.Property(person => person.DeletedAt)
            .HasColumnName("deleted_at");

        builder.HasQueryFilter(person => person.DeletedAt == null);

        builder.HasIndex(person => person.TaxId)
            .HasDatabaseName("ux_people_tax_id_active")
            .IsUnique()
            .HasFilter("deleted_at IS NULL");

        builder.HasIndex(person => person.Email)
            .HasDatabaseName("ux_people_email_active")
            .IsUnique()
            .HasFilter("deleted_at IS NULL");
    }
}
