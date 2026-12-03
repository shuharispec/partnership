using FluentValidation.Results;

namespace Partnership.Application.Common.Validation;

public static class ValidationExtensions
{
    public static Dictionary<string, string[]> ToErrorDictionary(this ValidationResult validationResult)
    {
        ArgumentNullException.ThrowIfNull(validationResult);

        return validationResult.Errors
            .GroupBy(error => ToCamelCase(error.PropertyName), StringComparer.Ordinal)
            .ToDictionary(
                group => group.Key,
                group => group.Select(e => e.ErrorMessage).Distinct().ToArray(),
                StringComparer.Ordinal);
    }

    private static string ToCamelCase(string propertyName)
    {
        if (string.IsNullOrEmpty(propertyName))
        {
            return string.Empty;
        }

        return char.ToLowerInvariant(propertyName[0]) + propertyName[1..];
    }
}
