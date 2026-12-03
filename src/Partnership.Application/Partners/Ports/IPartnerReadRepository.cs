using Partnership.Application.Common.Models;
using Partnership.Application.Partners.Queries.GetPartners;

namespace Partnership.Application.Partners.Ports;

public interface IPartnerReadRepository
{
    Task<PartnerDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<PagedResult<PartnerDto>> GetPagedAsync(
        GetPartnersFilter filter,
        CancellationToken cancellationToken);
}
