using Partnership.Domain.Common;

namespace Partnership.Domain.Partners.Events;

public sealed record PartnerTierChangedDomainEvent(
    Guid EventId,
    Guid PartnerId,
    PartnerTier PreviousTier,
    PartnerTier NewTier,
    DateTimeOffset OccurredAt) : IDomainEvent;
