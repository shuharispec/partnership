using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Partners.Ports;

public sealed record PartnerConflictInfo(TaxId TaxId, Email Email);

public interface IPartnerRepository
{
    Task<Partner?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<PartnerConflictInfo?> FindConflictAsync(
        TaxId taxId,
        Email email,
        Guid? excludeId,
        CancellationToken cancellationToken);

    void Add(Partner partner);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
