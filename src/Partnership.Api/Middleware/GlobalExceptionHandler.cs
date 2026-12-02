using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Partnership.Api.Services;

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
        var (statusCode, title, detail) = MapException(exception);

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

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(
            problemDetails,
            options: null,
            contentType: "application/problem+json",
            cancellationToken: cancellationToken);

        return true;
    }

    private (int StatusCode, string Title, string Detail) MapException(Exception exception)
    {
        if (exception is PartnerConflictException conflictException)
        {
            return (StatusCodes.Status409Conflict, "Conflict", conflictException.Message);
        }

        if (exception is DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } })
        {
            return (
                StatusCodes.Status409Conflict,
                "Conflict",
                "A partner with the same taxId or email already exists.");
        }

        if (exception is BadHttpRequestException badRequestException)
        {
            return (
                StatusCodes.Status400BadRequest,
                "Bad Request",
                environment.IsDevelopment()
                    ? badRequestException.Message
                    : "The request payload is invalid.");
        }

        return (
            StatusCodes.Status500InternalServerError,
            "Internal Server Error",
            environment.IsDevelopment()
                ? exception.Message
                : "An unexpected error occurred. Please contact support with the traceId.");
    }
}
