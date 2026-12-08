using Partnership.Domain.Common;

namespace Partnership.Domain.Partners.Events;

public sealed record PartnerCreatedDomainEvent(
    Guid EventId,
    Guid PartnerId,
    Guid UserId,
    PartnerTier Tier,
    PartnerStatus Status,
    DateTimeOffset OccurredAt) : IDomainEvent;
