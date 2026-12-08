using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Partners.Commands.UpdatePartner;

public sealed class UpdatePartnerCommandHandler(
    IPartnerRepository repository,
    TimeProvider timeProvider) : ICommandHandler<UpdatePartnerCommand, PartnerDto?>
{
    public async Task<PartnerDto?> HandleAsync(
        UpdatePartnerCommand command,
        CancellationToken cancellationToken)
    {
        var partner = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (partner is null)
        {
            return null;
        }

        var person = await repository.GetPersonByPartnerIdAsync(command.Id, cancellationToken);
        if (person is null)
        {
            return null;
        }

        var taxId = TaxId.Create(command.TaxId);
        var email = Email.Create(command.Email);

        var conflict = await repository.FindPersonConflictAsync(taxId, email, excludePersonId: person.Id, cancellationToken);
        if (conflict is not null)
        {
            if (conflict.TaxId == taxId)
            {
                throw new PartnerConflictException($"An active person with taxId '{taxId.Value}' already exists.");
            }

            throw new PartnerConflictException($"An active person with email '{email.Value}' already exists.");
        }

        var now = timeProvider.GetUtcNow();
        person.UpdateDetails(command.Name, taxId, email, now);
        partner.ChangeTier(command.Tier, now);
        partner.ChangeStatus(command.Status, now);

        await repository.SaveChangesAsync(cancellationToken);

        return PartnerDto.FromEntities(partner, person);
    }
}
