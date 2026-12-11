using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.CapTable;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class CompanyEquityConfiguration : IEntityTypeConfiguration<CompanyEquity>
{
    public void Configure(EntityTypeBuilder<CompanyEquity> builder)
    {
        builder.ToTable("company_equities", table =>
        {
            table.HasCheckConstraint("ck_company_equities_total", "total_authorized >= 0");
        });

        builder.HasKey(e => e.Id);
        builder.Ignore(e => e.DomainEvents);

        builder.Property(e => e.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(e => e.TotalAuthorized)
            .HasColumnName("total_authorized")
            .IsRequired();

        builder.Property(e => e.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.Property(e => e.RowVersion)
            .IsRowVersion();
    }
}
