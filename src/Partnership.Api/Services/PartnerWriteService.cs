using Microsoft.EntityFrameworkCore;
using Partnership.Api.Contracts;
using Partnership.Api.Data;
using Partnership.Api.Domain;

namespace Partnership.Api.Services;

public sealed class PartnerWriteService(
    PartnershipDbContext dbContext,
    TimeProvider timeProvider) : IPartnerWriteService
{
    public async Task<PartnerResponse> CreateAsync(
        CreatePartnerRequest request,
        CancellationToken cancellationToken)
    {
        var normalizedTaxId = Partner.NormalizeTaxId(request.TaxId);
        var normalizedEmail = Partner.NormalizeEmail(request.Email);

        await EnsureUniqueAsync(normalizedTaxId, normalizedEmail, excludeId: null, cancellationToken);

        var now = timeProvider.GetUtcNow();
        var partner = new Partner
        {
            Id = Guid.NewGuid(),
            Name = request.Name.Trim(),
            TaxId = normalizedTaxId,
            Email = normalizedEmail,
            Tier = request.Tier,
            Status = request.Status ?? PartnerStatus.Pending,
            CreatedAt = now,
            UpdatedAt = now
        };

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

        var normalizedTaxId = Partner.NormalizeTaxId(request.TaxId);
        var normalizedEmail = Partner.NormalizeEmail(request.Email);

        await EnsureUniqueAsync(normalizedTaxId, normalizedEmail, excludeId: id, cancellationToken);

        partner.Name = request.Name.Trim();
        partner.TaxId = normalizedTaxId;
        partner.Email = normalizedEmail;
        partner.Tier = request.Tier;
        partner.Status = request.Status;
        partner.UpdatedAt = timeProvider.GetUtcNow();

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

        var now = timeProvider.GetUtcNow();
        partner.DeletedAt = now;
        partner.UpdatedAt = now;

        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private async Task EnsureUniqueAsync(
        string normalizedTaxId,
        string normalizedEmail,
        Guid? excludeId,
        CancellationToken cancellationToken)
    {
        var lowerEmail = normalizedEmail.ToLowerInvariant();

        var conflict = await dbContext.Partners
            .AsNoTracking()
            .Where(p => excludeId == null || p.Id != excludeId.Value)
            .Where(p => p.TaxId == normalizedTaxId || p.Email.ToLower() == lowerEmail)
            .Select(p => new { p.TaxId, p.Email })
            .FirstOrDefaultAsync(cancellationToken);

        if (conflict is null)
        {
            return;
        }

        if (string.Equals(conflict.TaxId, normalizedTaxId, StringComparison.Ordinal))
        {
            throw new PartnerConflictException($"An active partner with taxId '{normalizedTaxId}' already exists.");
        }

        throw new PartnerConflictException($"An active partner with email '{normalizedEmail}' already exists.");
    }
}
