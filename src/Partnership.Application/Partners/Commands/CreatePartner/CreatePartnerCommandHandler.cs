using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Common;
using Partnership.Domain.Partners;

namespace Partnership.Application.Partners.Commands.CreatePartner;

public sealed class CreatePartnerCommandHandler(
    IPartnerRepository repository,
    TimeProvider timeProvider) : ICommandHandler<CreatePartnerCommand, PartnerDto>
{
    public async Task<PartnerDto> HandleAsync(
        CreatePartnerCommand command,
        CancellationToken cancellationToken)
    {
        var account = await repository.GetPersonByIdAsync(command.PersonId, cancellationToken);
        if (account is null)
        {
            throw new DomainException(
                "partner.person_not_found",
                $"Registered person '{command.PersonId}' was not found.");
        }

        if (await repository.ExistsByUserIdAsync(account.UserId, cancellationToken))
        {
            throw new PartnerConflictException(
                $"Person '{account.Person.Name}' is already registered as an active partner.");
        }

        var partner = Partner.Create(
            userId: account.UserId,
            tier: command.Tier,
            utcNow: timeProvider.GetUtcNow(),
            status: command.Status ?? PartnerStatus.Pending);

        repository.Add(partner);
        await repository.GrantPartnerRoleAsync(account.UserId, cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        return PartnerDto.FromEntities(partner, account.Person);
    }
}
