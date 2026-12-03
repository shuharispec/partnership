using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Application.Partners.Commands.CreatePartner;

public sealed class CreatePartnerCommandHandler(
    IPartnerRepository repository,
    TimeProvider timeProvider) : ICommandHandler<CreatePartnerCommand, PartnerDto>
{
    public async Task<PartnerDto> HandleAsync(
        CreatePartnerCommand command,
        CancellationToken cancellationToken)
    {
        var taxId = TaxId.Create(command.TaxId);
        var email = Email.Create(command.Email);

        var conflict = await repository.FindConflictAsync(taxId, email, excludeId: null, cancellationToken);
        if (conflict is not null)
        {
            if (conflict.TaxId == taxId)
            {
                throw new PartnerConflictException($"An active partner with taxId '{taxId.Value}' already exists.");
            }

            throw new PartnerConflictException($"An active partner with email '{email.Value}' already exists.");
        }

        var partner = Partner.Create(
            name: command.Name,
            taxId: taxId,
            email: email,
            tier: command.Tier,
            utcNow: timeProvider.GetUtcNow(),
            status: command.Status ?? PartnerStatus.Pending);

        repository.Add(partner);
        await repository.SaveChangesAsync(cancellationToken);

        return PartnerDto.FromEntity(partner);
    }
}
