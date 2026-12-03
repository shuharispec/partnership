namespace Partnership.Application.Common.Exceptions;

public sealed class PartnerConflictException(string message) : Exception(message);
