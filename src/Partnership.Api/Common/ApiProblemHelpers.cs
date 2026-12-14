using FluentValidation.Results;
using Microsoft.AspNetCore.Http.HttpResults;
using Partnership.Application.Common.Validation;

namespace Partnership.Api.Common;

internal static class ApiProblemHelpers
{
    public static ValidationProblem ToValidationProblem(this ValidationResult validationResult)
    {
        var errors = validationResult.ToErrorDictionary();
        var errorCodes = validationResult.ToErrorCodeDictionary();
        var extensions = errorCodes.Count > 0
            ? new Dictionary<string, object?> { ["errorCodes"] = errorCodes }
            : null;

        return TypedResults.ValidationProblem(errors, extensions: extensions);
    }

    public static ProblemHttpResult ProblemWithCode(int statusCode, string title, string detail, string code) =>
        TypedResults.Problem(
            title: title,
            detail: detail,
            statusCode: statusCode,
            extensions: new Dictionary<string, object?> { ["code"] = code });
}
