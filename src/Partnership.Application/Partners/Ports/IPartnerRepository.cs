using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Partners.Ports;

public sealed record PartnerConflictInfo(TaxId TaxId, Email Email);

public sealed record RegisteredPersonAccount(Person Person, Guid UserId);

public interface IPartnerRepository
{
    Task<Partner?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<RegisteredPersonAccount?> GetPersonByIdAsync(Guid personId, CancellationToken cancellationToken);

    Task<Person?> GetPersonByPartnerIdAsync(Guid partnerId, CancellationToken cancellationToken);

    Task<bool> ExistsByUserIdAsync(Guid userId, CancellationToken cancellationToken);

    Task<PartnerConflictInfo?> FindPersonConflictAsync(
        TaxId taxId,
        Email email,
        Guid? excludePersonId,
        CancellationToken cancellationToken);

    Task GrantPartnerRoleAsync(Guid userId, CancellationToken cancellationToken);

    Task RevokePartnerRoleAsync(Guid userId, CancellationToken cancellationToken);

    void Add(Partner partner);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
