using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Partnership.Domain.Campaigns;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.Treasury;
using Partnership.Infrastructure.Auth;

namespace Partnership.Infrastructure.Persistence;

public sealed class PartnershipDbContext(DbContextOptions<PartnershipDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Person> People => Set<Person>();
    public DbSet<Partner> Partners => Set<Partner>();
    public DbSet<CompanyEquity> CompanyEquities => Set<CompanyEquity>();
    public DbSet<CapTableEntry> CapTableEntries => Set<CapTableEntry>();
    public DbSet<CapTableLedgerEntry> CapTableLedgerEntries => Set<CapTableLedgerEntry>();
    public DbSet<Campaign> Campaigns => Set<Campaign>();
    public DbSet<CampaignLot> CampaignLots => Set<CampaignLot>();
    public DbSet<AdhesionRequest> AdhesionRequests => Set<AdhesionRequest>();
    public DbSet<QuotaLot> QuotaLots => Set<QuotaLot>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PartnershipDbContext).Assembly);

        modelBuilder.Entity<ApplicationUser>(builder =>
        {
            builder.ToTable("partnership_users");

            builder.Property(u => u.PersonId)
                .HasColumnName("person_id")
                .IsRequired();

            builder.HasOne<Person>()
                .WithOne()
                .HasForeignKey<ApplicationUser>(u => u.PersonId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(u => u.PersonId)
                .HasDatabaseName("ux_partnership_users_person_id")
                .IsUnique();
        });
    }
}
