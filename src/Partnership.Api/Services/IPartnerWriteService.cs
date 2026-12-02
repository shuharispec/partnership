using Partnership.Api.Contracts;

namespace Partnership.Api.Services;

public interface IPartnerWriteService
{
    Task<PartnerResponse> CreateAsync(CreatePartnerRequest request, CancellationToken cancellationToken);
    Task<PartnerResponse?> UpdateAsync(Guid id, UpdatePartnerRequest request, CancellationToken cancellationToken);
    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken);
}
