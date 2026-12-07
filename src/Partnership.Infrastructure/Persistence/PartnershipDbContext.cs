using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Partnership.Domain.Campaigns;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;
using Partnership.Infrastructure.Auth;

namespace Partnership.Infrastructure.Persistence;

public sealed class PartnershipDbContext(DbContextOptions<PartnershipDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Partner> Partners => Set<Partner>();
    public DbSet<CompanyEquity> CompanyEquities => Set<CompanyEquity>();
    public DbSet<CapTableEntry> CapTableEntries => Set<CapTableEntry>();
    public DbSet<Campaign> Campaigns => Set<Campaign>();
    public DbSet<AdhesionRequest> AdhesionRequests => Set<AdhesionRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PartnershipDbContext).Assembly);
    }
}
