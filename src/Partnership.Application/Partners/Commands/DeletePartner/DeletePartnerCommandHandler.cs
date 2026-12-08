using Partnership.Application.Common.CQRS;
using Partnership.Application.Partners.Ports;

namespace Partnership.Application.Partners.Commands.DeletePartner;

public sealed record DeletePartnerCommand(Guid Id);

public sealed class DeletePartnerCommandHandler(
    IPartnerRepository repository,
    TimeProvider timeProvider) : ICommandHandler<DeletePartnerCommand, bool>
{
    public async Task<bool> HandleAsync(
        DeletePartnerCommand command,
        CancellationToken cancellationToken)
    {
        var partner = await repository.GetByIdAsync(command.Id, cancellationToken);
        if (partner is null)
        {
            return false;
        }

        partner.SoftDelete(timeProvider.GetUtcNow());
        await repository.RevokePartnerRoleAsync(partner.UserId, cancellationToken);
        await repository.SaveChangesAsync(cancellationToken);

        return true;
    }
}
