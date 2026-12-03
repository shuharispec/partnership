using Microsoft.EntityFrameworkCore;
using Npgsql;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Infrastructure.Persistence.Repositories;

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

    public async Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            throw new PartnerConflictException("A partner with the same taxId or email already exists.");
        }
    }
}
