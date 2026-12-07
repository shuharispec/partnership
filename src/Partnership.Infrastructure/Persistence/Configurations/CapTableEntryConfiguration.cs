using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class CapTableEntryConfiguration : IEntityTypeConfiguration<CapTableEntry>
{
    public void Configure(EntityTypeBuilder<CapTableEntry> builder)
    {
        builder.ToTable("cap_table_entries", table =>
        {
            table.HasCheckConstraint(
                "ck_cap_table_entries_partner_type",
                "partner_type IN ('Ativo', 'Eletivo')");
            table.HasCheckConstraint(
                "ck_cap_table_entries_quotas",
                "quotas >= 0");
        });

        builder.HasKey(e => e.Id);
        builder.Ignore(e => e.DomainEvents);

        builder.Property(e => e.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(e => e.PartnerId)
            .HasColumnName("partner_id")
            .IsRequired();

        builder.HasIndex(e => e.PartnerId)
            .IsUnique()
            .HasDatabaseName("ix_cap_table_entries_partner_id");

        builder.HasOne<Partner>()
            .WithMany()
            .HasForeignKey(e => e.PartnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(e => e.PartnerType)
            .HasColumnName("partner_type")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(e => e.Quotas)
            .HasColumnName("quotas")
            .IsRequired();

        builder.Property(e => e.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();
    }
}
