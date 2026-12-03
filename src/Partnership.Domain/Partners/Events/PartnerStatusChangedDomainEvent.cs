using Partnership.Domain.Common;

namespace Partnership.Domain.Partners.Events;

public sealed record PartnerStatusChangedDomainEvent(
    Guid EventId,
    Guid PartnerId,
    PartnerStatus PreviousStatus,
    PartnerStatus NewStatus,
    DateTimeOffset OccurredAt) : IDomainEvent;
