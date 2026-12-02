using System.Net.Mail;
using Partnership.Api.Contracts;
using Partnership.Api.Domain;

namespace Partnership.Api.Endpoints;

public static class PartnerRequestValidator
{
    public const int MaxNameLength = 200;
    public const int MaxTaxIdLength = 32;
    public const int MaxEmailLength = 254;
    public const int MaxPageSize = 100;

    public static Dictionary<string, string[]> ValidateCreate(CreatePartnerRequest request)
    {
        var errors = ValidateCoreFields(request.Name, request.TaxId, request.Email, request.Tier);

        if (request.Status.HasValue && !Enum.IsDefined(request.Status.Value))
        {
            errors["status"] = ["Status must be one of: Pending, Active, Suspended."];
        }

        return errors;
    }

    public static Dictionary<string, string[]> ValidateUpdate(UpdatePartnerRequest request)
    {
        var errors = ValidateCoreFields(request.Name, request.TaxId, request.Email, request.Tier);

        if (!Enum.IsDefined(request.Status))
        {
            errors["status"] = ["Status must be one of: Pending, Active, Suspended."];
        }

        return errors;
    }

    public static (PartnerListQuery? Query, Dictionary<string, string[]> Errors) ValidateListQuery(
        string? search,
        string? tier,
        string? status,
        int? page,
        int? pageSize)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var resolvedPage = page ?? 1;
        var resolvedPageSize = pageSize ?? 20;

        if (resolvedPage < 1)
        {
            errors["page"] = ["Page must be greater than or equal to 1."];
        }

        if (resolvedPageSize < 1 || resolvedPageSize > MaxPageSize)
        {
            errors["pageSize"] = [$"PageSize must be between 1 and {MaxPageSize}."];
        }

        PartnerTier? parsedTier = null;
        if (!string.IsNullOrWhiteSpace(tier))
        {
            if (Enum.TryParse<PartnerTier>(tier.Trim(), ignoreCase: true, out var validTier)
                && Enum.IsDefined(validTier))
            {
                parsedTier = validTier;
            }
            else
            {
                errors["tier"] = ["Tier must be one of: Bronze, Silver, Gold."];
            }
        }

        PartnerStatus? parsedStatus = null;
        if (!string.IsNullOrWhiteSpace(status))
        {
            if (Enum.TryParse<PartnerStatus>(status.Trim(), ignoreCase: true, out var validStatus)
                && Enum.IsDefined(validStatus))
            {
                parsedStatus = validStatus;
            }
            else
            {
                errors["status"] = ["Status must be one of: Pending, Active, Suspended."];
            }
        }

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var query = new PartnerListQuery(
            Search: string.IsNullOrWhiteSpace(search) ? null : search.Trim(),
            Tier: parsedTier,
            Status: parsedStatus,
            Page: resolvedPage,
            PageSize: resolvedPageSize);

        return (query, errors);
    }

    private static Dictionary<string, string[]> ValidateCoreFields(
        string? name,
        string? taxId,
        string? email,
        PartnerTier tier)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);

        var trimmedName = name?.Trim() ?? string.Empty;
        if (trimmedName.Length == 0)
        {
            errors["name"] = ["Name is required."];
        }
        else if (trimmedName.Length > MaxNameLength)
        {
            errors["name"] = [$"Name must not exceed {MaxNameLength} characters."];
        }

        var normalizedTaxId = Partner.NormalizeTaxId(taxId);
        if (normalizedTaxId.Length == 0)
        {
            errors["taxId"] = ["TaxId is required and must contain alphanumeric characters."];
        }
        else if (normalizedTaxId.Length > MaxTaxIdLength)
        {
            errors["taxId"] = [$"TaxId must not exceed {MaxTaxIdLength} alphanumeric characters."];
        }

        var normalizedEmail = Partner.NormalizeEmail(email);
        if (normalizedEmail.Length == 0)
        {
            errors["email"] = ["Email is required."];
        }
        else if (normalizedEmail.Length > MaxEmailLength || !IsValidEmail(normalizedEmail))
        {
            errors["email"] = [$"Email must be a valid email address up to {MaxEmailLength} characters."];
        }

        if (!Enum.IsDefined(tier))
        {
            errors["tier"] = ["Tier must be one of: Bronze, Silver, Gold."];
        }

        return errors;
    }

    private static bool IsValidEmail(string email)
    {
        if (email.Any(char.IsWhiteSpace))
        {
            return false;
        }

        if (!MailAddress.TryCreate(email, out var address))
        {
            return false;
        }

        var atIndex = address.Address.IndexOf('@', StringComparison.Ordinal);
        return string.Equals(address.Address, email, StringComparison.Ordinal)
            && atIndex > 0
            && address.Address.IndexOf('.', atIndex) > atIndex + 1;
    }
}
