namespace Partnership.Application.People.Ports;

public interface IPersonDirectory
{
    Task<IReadOnlyList<PersonSummaryDto>> GetPeopleAsync(
        bool? promotedOnly = null,
        CancellationToken cancellationToken = default);

    Task<PersonSummaryDto?> PromoteToAdminAsync(
        Guid personId,
        CancellationToken cancellationToken = default);
}
