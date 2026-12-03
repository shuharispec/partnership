using Microsoft.EntityFrameworkCore;
using Partnership.Domain.Partners;

namespace Partnership.Api.Data;

public sealed class PartnershipDbContext(DbContextOptions<PartnershipDbContext> options) : DbContext(options)
{
    public DbSet<Partner> Partners => Set<Partner>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PartnershipDbContext).Assembly);
    }
}
