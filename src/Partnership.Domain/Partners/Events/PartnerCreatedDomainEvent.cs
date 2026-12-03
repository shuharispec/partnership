using Partnership.Domain.Common;

namespace Partnership.Domain.Partners.Events;

public sealed record PartnerCreatedDomainEvent(
    Guid EventId,
    Guid PartnerId,
    string Name,
    string TaxId,
    string Email,
    PartnerTier Tier,
    PartnerStatus Status,
    DateTimeOffset OccurredAt) : IDomainEvent;
