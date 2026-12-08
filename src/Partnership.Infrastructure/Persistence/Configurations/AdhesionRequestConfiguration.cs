using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.Campaigns;
using Partnership.Domain.Partners;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class AdhesionRequestConfiguration : IEntityTypeConfiguration<AdhesionRequest>
{
    public void Configure(EntityTypeBuilder<AdhesionRequest> builder)
    {
        builder.ToTable("adhesion_requests", table =>
        {
            table.HasCheckConstraint(
                "ck_adhesion_requests_status",
                "status IN ('Pending', 'Approved', 'Rejected')");
            table.HasCheckConstraint(
                "ck_adhesion_requests_quotas",
                "requested_quotas > 0");
            table.HasCheckConstraint(
                "ck_adhesion_requests_amounts",
                "unit_price > 0 AND total_amount > 0");
        });

        builder.HasKey(a => a.Id);
        builder.Ignore(a => a.DomainEvents);

        builder.Property(a => a.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(a => a.CampaignId)
            .HasColumnName("campaign_id")
            .IsRequired();

        builder.Property(a => a.PartnerId)
            .HasColumnName("partner_id")
            .IsRequired();

        builder.Property(a => a.PartnerName)
            .HasColumnName("partner_name")
            .HasMaxLength(AdhesionRequest.MaxPartnerNameLength)
            .IsRequired();

        builder.Property(a => a.RequestedQuotas)
            .HasColumnName("requested_quotas")
            .IsRequired();

        builder.Property(a => a.UnitPrice)
            .HasColumnName("unit_price")
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(a => a.TotalAmount)
            .HasColumnName("total_amount")
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(a => a.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(a => a.RejectionReason)
            .HasColumnName("rejection_reason")
            .HasMaxLength(AdhesionRequest.MaxRejectionReasonLength);

        builder.Property(a => a.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(a => a.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.HasOne<Campaign>()
            .WithMany()
            .HasForeignKey(a => a.CampaignId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Partner>()
            .WithMany()
            .HasForeignKey(a => a.PartnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(a => new { a.CampaignId, a.PartnerId, a.Status });
    }
}
