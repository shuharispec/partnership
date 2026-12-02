namespace Partnership.Api.Services;

public sealed class PartnerConflictException(string message) : Exception(message);
