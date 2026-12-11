using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Treasury;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class CampaignLotConfiguration : IEntityTypeConfiguration<CampaignLot>
{
    public void Configure(EntityTypeBuilder<CampaignLot> builder)
    {
        builder.ToTable("campaign_lots");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.CampaignId)
            .HasColumnName("campaign_id")
            .IsRequired();

        builder.Property(x => x.QuotaLotId)
            .HasColumnName("quota_lot_id")
            .IsRequired();

        builder.Property(x => x.AllocatedQuotas)
            .HasColumnName("allocated_quotas")
            .IsRequired();

        builder.Property(x => x.ConsumedQuotas)
            .HasColumnName("consumed_quotas")
            .IsRequired();

        builder.Property(x => x.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(x => x.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.Ignore(x => x.RemainingQuotas);

        builder.HasIndex(x => new { x.CampaignId, x.QuotaLotId })
            .HasDatabaseName("ux_campaign_lots_campaign_id_quota_lot_id")
            .IsUnique();

        builder.HasOne<Campaign>()
            .WithMany()
            .HasForeignKey(x => x.CampaignId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<QuotaLot>()
            .WithMany()
            .HasForeignKey(x => x.QuotaLotId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
