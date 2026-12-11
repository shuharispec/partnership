using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.Partners;
using Partnership.Domain.Treasury;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class QuotaLotConfiguration : IEntityTypeConfiguration<QuotaLot>
{
    public void Configure(EntityTypeBuilder<QuotaLot> builder)
    {
        builder.ToTable("quota_lots", table =>
        {
            table.HasCheckConstraint(
                "ck_quota_lots_owner_type",
                "owner_type IN ('Treasury', 'Partner')");
            table.HasCheckConstraint(
                "ck_quota_lots_origin",
                "origin IN ('Founding', 'CapitalIncrease', 'Buyback', 'Adjustment', 'Other')");
            table.HasCheckConstraint(
                "ck_quota_lots_status",
                "status IN ('Active', 'Exhausted', 'Cancelled')");
            table.HasCheckConstraint(
                "ck_quota_lots_non_negative",
                "total_quotas >= 0 AND available_quotas >= 0 AND locked_quotas >= 0 AND in_negotiation_quotas >= 0");
            table.HasCheckConstraint(
                "ck_quota_lots_balance",
                "available_quotas + locked_quotas + in_negotiation_quotas = total_quotas");
            table.HasCheckConstraint(
                "ck_quota_lots_owner_partner",
                "(owner_type = 'Treasury' AND partner_id IS NULL) OR (owner_type = 'Partner' AND partner_id IS NOT NULL)");
            table.HasCheckConstraint(
                "ck_quota_lots_unit_value",
                "unit_accounting_value >= 0");
        });

        builder.HasKey(l => l.Id);
        builder.Ignore(l => l.DomainEvents);

        builder.Property(l => l.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(l => l.OwnerType)
            .HasColumnName("owner_type")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(l => l.PartnerId)
            .HasColumnName("partner_id");

        builder.HasOne<Partner>()
            .WithMany()
            .HasForeignKey(l => l.PartnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(l => l.ParentLotId)
            .HasColumnName("parent_lot_id");

        builder.HasOne<QuotaLot>()
            .WithMany()
            .HasForeignKey(l => l.ParentLotId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(l => l.TotalQuotas)
            .HasColumnName("total_quotas")
            .IsRequired();

        builder.Property(l => l.AvailableQuotas)
            .HasColumnName("available_quotas")
            .IsRequired();

        builder.Property(l => l.LockedQuotas)
            .HasColumnName("locked_quotas")
            .IsRequired();

        builder.Property(l => l.InNegotiationQuotas)
            .HasColumnName("in_negotiation_quotas")
            .IsRequired();

        builder.Property(l => l.UnitAccountingValue)
            .HasColumnName("unit_accounting_value")
            .HasPrecision(18, 4)
            .IsRequired();

        builder.Property(l => l.AcquisitionDate)
            .HasColumnName("acquisition_date")
            .IsRequired();

        builder.Property(l => l.Origin)
            .HasColumnName("origin")
            .HasConversion<string>()
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(l => l.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(l => l.Notes)
            .HasColumnName("notes");

        builder.Property(l => l.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(l => l.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.Property(l => l.RowVersion)
            .IsRowVersion();

        builder.HasIndex(l => new { l.OwnerType, l.Status })
            .HasDatabaseName("ix_quota_lots_owner_status");

        builder.HasIndex(l => l.PartnerId)
            .HasDatabaseName("ix_quota_lots_partner_id");

        builder.HasIndex(l => l.ParentLotId)
            .HasDatabaseName("ix_quota_lots_parent_lot_id");
    }
}
