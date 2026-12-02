using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Api.Domain;

namespace Partnership.Api.Data.Configurations;

public sealed class PartnerConfiguration : IEntityTypeConfiguration<Partner>
{
    public void Configure(EntityTypeBuilder<Partner> builder)
    {
        builder.ToTable("partners", table =>
        {
            table.HasCheckConstraint(
                "ck_partners_tier",
                "tier IN ('Bronze', 'Silver', 'Gold')");
            table.HasCheckConstraint(
                "ck_partners_status",
                "status IN ('Pending', 'Active', 'Suspended')");
        });

        builder.HasKey(partner => partner.Id);

        builder.Property(partner => partner.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(partner => partner.Name)
            .HasColumnName("name")
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(partner => partner.TaxId)
            .HasColumnName("tax_id")
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(partner => partner.Email)
            .HasColumnName("email")
            .HasMaxLength(254)
            .IsRequired();

        builder.Property(partner => partner.Tier)
            .HasColumnName("tier")
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(partner => partner.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(partner => partner.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(partner => partner.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.Property(partner => partner.DeletedAt)
            .HasColumnName("deleted_at");

        builder.HasQueryFilter(partner => partner.DeletedAt == null);

        builder.HasIndex(partner => partner.TaxId)
            .HasDatabaseName("ux_partners_tax_id_active")
            .IsUnique()
            .HasFilter("deleted_at IS NULL");

        builder.HasIndex(partner => new { partner.Status, partner.Tier })
            .HasDatabaseName("ix_partners_status_tier")
            .HasFilter("deleted_at IS NULL");
    }
}
