using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Common.Validation;
using Partnership.Domain.Common;

namespace Partnership.Api.Middleware;

public sealed class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IHostEnvironment environment) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        if (exception is ValidationException validationException)
        {
            logger.LogWarning(exception, "Validation failed with 400 while processing {Method} {Path}",
                httpContext.Request.Method,
                httpContext.Request.Path);

            var validationResult = new ValidationResult(validationException.Errors);
            var errors = validationResult.ToErrorDictionary();
            var errorCodes = validationResult.ToErrorCodeDictionary();
            var validationProblem = new ValidationProblemDetails(errors)
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "One or more validation errors occurred.",
                Instance = httpContext.Request.Path
            };
            validationProblem.Extensions["traceId"] = httpContext.TraceIdentifier;
            if (errorCodes.Count > 0)
            {
                validationProblem.Extensions["errorCodes"] = errorCodes;
            }

            httpContext.Response.StatusCode = StatusCodes.Status400BadRequest;
            await httpContext.Response.WriteAsJsonAsync(
                validationProblem,
                options: null,
                contentType: "application/problem+json",
                cancellationToken: cancellationToken);

            return true;
        }

        var (statusCode, title, detail, errorCode) = MapException(exception);

        if (statusCode >= StatusCodes.Status500InternalServerError)
        {
            logger.LogError(exception, "Unhandled exception while processing {Method} {Path}",
                httpContext.Request.Method,
                httpContext.Request.Path);
        }
        else
        {
            logger.LogWarning(exception, "Request failed with {StatusCode} while processing {Method} {Path}",
                statusCode,
                httpContext.Request.Method,
                httpContext.Request.Path);
        }

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problemDetails.Extensions["traceId"] = httpContext.TraceIdentifier;
        if (errorCode is not null)
        {
            problemDetails.Extensions["code"] = errorCode;
        }

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(
            problemDetails,
            options: null,
            contentType: "application/problem+json",
            cancellationToken: cancellationToken);

        return true;
    }

    private (int StatusCode, string Title, string Detail, string? ErrorCode) MapException(Exception exception)
    {
        if (exception is DomainException domainException)
        {
            return (
                StatusCodes.Status422UnprocessableEntity,
                "Unprocessable Entity",
                domainException.Message,
                domainException.Code);
        }

        if (exception is ResourceNotFoundException notFoundException)
        {
            return (
                StatusCodes.Status404NotFound,
                "Not Found",
                notFoundException.Message,
                notFoundException.Code);
        }

        if (exception is PartnerConflictException conflictException)
        {
            return (StatusCodes.Status409Conflict, "Conflict", conflictException.Message, "partner.conflict");
        }

        if (exception is ConcurrencyConflictException concurrencyException)
        {
            return (StatusCodes.Status409Conflict, "Conflict", concurrencyException.Message, "treasury.concurrency_conflict");
        }

        if (exception is BadHttpRequestException badRequestException)
        {
            return (
                StatusCodes.Status400BadRequest,
                "Bad Request",
                environment.IsDevelopment()
                    ? badRequestException.Message
                    : "The request payload is invalid.",
                null);
        }

        return (
            StatusCodes.Status500InternalServerError,
            "Internal Server Error",
            environment.IsDevelopment()
                ? exception.Message
                : "An unexpected error occurred. Please contact support with the traceId.",
            null);
    }
}
