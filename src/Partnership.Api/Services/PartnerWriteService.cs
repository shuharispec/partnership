using Microsoft.EntityFrameworkCore;
using Partnership.Api.Contracts;
using Partnership.Api.Data;
using Partnership.Domain.Partners;
using Partnership.Domain.ValueObjects;

namespace Partnership.Api.Services;

public sealed class PartnerWriteService(
    PartnershipDbContext dbContext,
    TimeProvider timeProvider) : IPartnerWriteService
{
    public async Task<PartnerResponse> CreateAsync(
        CreatePartnerRequest request,
        CancellationToken cancellationToken)
    {
        var taxId = TaxId.Create(request.TaxId);
        var email = Email.Create(request.Email);

        await EnsureUniqueAsync(taxId, email, excludeId: null, cancellationToken);

        var now = timeProvider.GetUtcNow();
        var partner = Partner.Create(
            name: request.Name,
            taxId: taxId,
            email: email,
            tier: request.Tier,
            utcNow: now,
            status: request.Status ?? PartnerStatus.Pending);

        dbContext.Partners.Add(partner);
        await dbContext.SaveChangesAsync(cancellationToken);

        return PartnerResponse.FromEntity(partner);
    }

    public async Task<PartnerResponse?> UpdateAsync(
        Guid id,
        UpdatePartnerRequest request,
        CancellationToken cancellationToken)
    {
        var partner = await dbContext.Partners
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (partner is null)
        {
            return null;
        }

        var taxId = TaxId.Create(request.TaxId);
        var email = Email.Create(request.Email);

        await EnsureUniqueAsync(taxId, email, excludeId: id, cancellationToken);

        var now = timeProvider.GetUtcNow();
        partner.UpdateDetails(request.Name, taxId, email, now);
        partner.ChangeTier(request.Tier, now);
        partner.ChangeStatus(request.Status, now);

        await dbContext.SaveChangesAsync(cancellationToken);

        return PartnerResponse.FromEntity(partner);
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var partner = await dbContext.Partners
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (partner is null)
        {
            return false;
        }

        partner.SoftDelete(timeProvider.GetUtcNow());

        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private async Task EnsureUniqueAsync(
        TaxId taxId,
        Email email,
        Guid? excludeId,
        CancellationToken cancellationToken)
    {
        var conflict = await dbContext.Partners
            .AsNoTracking()
            .Where(p => excludeId == null || p.Id != excludeId.Value)
            .Where(p => p.TaxId == taxId || p.Email == email)
            .Select(p => new { p.TaxId, p.Email })
            .FirstOrDefaultAsync(cancellationToken);

        if (conflict is null)
        {
            return;
        }

        if (conflict.TaxId == taxId)
        {
            throw new PartnerConflictException($"An active partner with taxId '{taxId.Value}' already exists.");
        }

        throw new PartnerConflictException($"An active partner with email '{email.Value}' already exists.");
    }
}
