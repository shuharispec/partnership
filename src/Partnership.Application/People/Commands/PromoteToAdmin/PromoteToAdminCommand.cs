using Partnership.Application.Common.CQRS;
using Partnership.Application.People.Ports;

namespace Partnership.Application.People.Commands.PromoteToAdmin;

public sealed record PromoteToAdminCommand(Guid PersonId);

public sealed class PromoteToAdminCommandHandler(IPersonDirectory directory)
    : ICommandHandler<PromoteToAdminCommand, PersonSummaryDto?>
{
    public Task<PersonSummaryDto?> HandleAsync(
        PromoteToAdminCommand command,
        CancellationToken cancellationToken = default)
        => directory.PromoteToAdminAsync(command.PersonId, cancellationToken);
}
