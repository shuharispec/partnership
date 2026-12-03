using Microsoft.EntityFrameworkCore;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Api.Data.Repositories;

public sealed class EfPartnerRepository(PartnershipDbContext dbContext) : IPartnerRepository
{
    public Task<Partner?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return dbContext.Partners.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
    }

    public Task<PartnerConflictInfo?> FindConflictAsync(
        TaxId taxId,
        Email email,
        Guid? excludeId,
        CancellationToken cancellationToken)
    {
        return dbContext.Partners
            .AsNoTracking()
            .Where(p => excludeId == null || p.Id != excludeId.Value)
            .Where(p => p.TaxId == taxId || p.Email == email)
            .Select(p => new PartnerConflictInfo(p.TaxId, p.Email))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public void Add(Partner partner)
    {
        dbContext.Partners.Add(partner);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        return dbContext.SaveChangesAsync(cancellationToken);
    }
}
