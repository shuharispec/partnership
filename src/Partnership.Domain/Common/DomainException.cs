namespace Partnership.Domain.Common;

public sealed class DomainException : Exception
{
    public string Code { get; }

    public DomainException(string code, string message)
        : base(message)
    {
        Code = string.IsNullOrWhiteSpace(code) ? "domain.error" : code.Trim();
    }

    public DomainException(string code, string message, Exception innerException)
        : base(message, innerException)
    {
        Code = string.IsNullOrWhiteSpace(code) ? "domain.error" : code.Trim();
    }
}
