using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.Campaigns;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class CampaignConfiguration : IEntityTypeConfiguration<Campaign>
{
    public void Configure(EntityTypeBuilder<Campaign> builder)
    {
        builder.ToTable("campaigns", table =>
        {
            table.HasCheckConstraint(
                "ck_campaigns_status",
                "status IN ('Draft', 'Active', 'Closed')");
            table.HasCheckConstraint(
                "ck_campaigns_quotas",
                "total_quotas > 0 AND remaining_quotas >= 0");
            table.HasCheckConstraint(
                "ck_campaigns_price",
                "unit_price > 0");
        });

        builder.HasKey(c => c.Id);
        builder.Ignore(c => c.DomainEvents);

        builder.Property(c => c.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(c => c.Name)
            .HasColumnName("name")
            .HasMaxLength(Campaign.MaxNameLength)
            .IsRequired();

        builder.Property(c => c.StartDate)
            .HasColumnName("start_date")
            .IsRequired();

        builder.Property(c => c.EndDate)
            .HasColumnName("end_date")
            .IsRequired();

        builder.Property(c => c.TotalQuotas)
            .HasColumnName("total_quotas")
            .IsRequired();

        builder.Property(c => c.RemainingQuotas)
            .HasColumnName("remaining_quotas")
            .IsRequired();

        builder.Property(c => c.UnitPrice)
            .HasColumnName("unit_price")
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(c => c.VestingMonths)
            .HasColumnName("vesting_months")
            .IsRequired();

        builder.Property(c => c.LockUpMonths)
            .HasColumnName("lock_up_months")
            .IsRequired();

        builder.Property(c => c.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(c => c.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(c => c.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();
    }
}
