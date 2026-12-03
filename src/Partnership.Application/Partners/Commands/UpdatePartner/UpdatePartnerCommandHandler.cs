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

        var taxId = TaxId.Create(command.TaxId);
        var email = Email.Create(command.Email);

        var conflict = await repository.FindConflictAsync(taxId, email, excludeId: command.Id, cancellationToken);
        if (conflict is not null)
        {
            if (conflict.TaxId == taxId)
            {
                throw new PartnerConflictException($"An active partner with taxId '{taxId.Value}' already exists.");
            }

            throw new PartnerConflictException($"An active partner with email '{email.Value}' already exists.");
        }

        var now = timeProvider.GetUtcNow();
        partner.UpdateDetails(command.Name, taxId, email, now);
        partner.ChangeTier(command.Tier, now);
        partner.ChangeStatus(command.Status, now);

        await repository.SaveChangesAsync(cancellationToken);

        return PartnerDto.FromEntity(partner);
    }
}
