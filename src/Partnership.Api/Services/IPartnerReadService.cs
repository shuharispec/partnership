using Partnership.Api.Contracts;

namespace Partnership.Api.Services;

public interface IPartnerReadService
{
    Task<PartnerResponse?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<PagedResponse<PartnerResponse>> GetPagedAsync(PartnerListQuery query, CancellationToken cancellationToken);
}
