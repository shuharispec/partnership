using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NSubstitute;
using Partnership.Api.Middleware;
using Partnership.Application.Common.Exceptions;
using Partnership.Domain.Common;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class GlobalExceptionHandlerTests
{
    [Fact]
    public async Task TryHandleAsync_ShouldReturn422ProblemDetails_ForDomainException()
    {
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(logger, environment);

        var (context, bodyStream) = CreateHttpContext("/api/v1/partners/123");
        var exception = new DomainException("partner.invalid_status_transition", "Cannot transition partner status.");

        var handled = await handler.TryHandleAsync(context, exception, CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status422UnprocessableEntity);
        context.Response.ContentType.ShouldStartWith("application/problem+json");

        var problem = await DeserializeProblemDetailsAsync(bodyStream);
        problem.Status.ShouldBe(StatusCodes.Status422UnprocessableEntity);
        problem.Title.ShouldBe("Unprocessable Entity");
        problem.Detail.ShouldBe("Cannot transition partner status.");
        problem.Extensions.ShouldContainKey("code");
        problem.Extensions["code"]?.ToString().ShouldBe("partner.invalid_status_transition");
        problem.Extensions.ShouldContainKey("traceId");
    }

    [Fact]
    public async Task TryHandleAsync_ShouldReturn404ProblemDetails_ForResourceNotFoundException()
    {
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(logger, environment);

        var (context, bodyStream) = CreateHttpContext("/api/v1/treasury/lots/missing/transfer");
        var exception = new ResourceNotFoundException("quotalot.not_found", "Quota lot was not found.");

        var handled = await handler.TryHandleAsync(context, exception, CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status404NotFound);
        var problem = await DeserializeProblemDetailsAsync(bodyStream);
        problem.Status.ShouldBe(StatusCodes.Status404NotFound);
        problem.Extensions["code"]?.ToString().ShouldBe("quotalot.not_found");
    }

    [Fact]
    public async Task TryHandleAsync_ShouldReturn409ProblemDetails_ForPartnerConflictException()
    {
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(logger, environment);

        var (context, bodyStream) = CreateHttpContext("/api/v1/partners");
        var exception = new PartnerConflictException("An active partner with taxId '12345678000199' already exists.");

        var handled = await handler.TryHandleAsync(context, exception, CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status409Conflict);
        context.Response.ContentType.ShouldStartWith("application/problem+json");

        var problem = await DeserializeProblemDetailsAsync(bodyStream);
        problem.Status.ShouldBe(StatusCodes.Status409Conflict);
        problem.Title.ShouldBe("Conflict");
        problem.Detail.ShouldNotBeNull();
        problem.Detail.ShouldContain("12345678000199");
        problem.Extensions.ShouldContainKey("code");
        problem.Extensions["code"]?.ToString().ShouldBe("partner.conflict");
        problem.Extensions.ShouldContainKey("traceId");
    }

    [Fact]
    public async Task TryHandleAsync_ShouldReturnAdditiveErrorCodes_ForValidationException()
    {
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(logger, environment);

        var (context, bodyStream) = CreateHttpContext("/api/v1/treasury/intake");
        var failures = new[]
        {
            new ValidationFailure("TotalQuotas", "Total quotas must be greater than zero.") { ErrorCode = "treasury.total_quotas_invalid" }
        };
        var exception = new ValidationException(failures);

        var handled = await handler.TryHandleAsync(context, exception, CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status400BadRequest);

        bodyStream.Position = 0;
        using var doc = await JsonDocument.ParseAsync(bodyStream);
        doc.RootElement.GetProperty("errors").GetProperty("totalQuotas")[0].GetString().ShouldBe("Total quotas must be greater than zero.");
        doc.RootElement.GetProperty("errorCodes").GetProperty("totalQuotas")[0].GetString().ShouldBe("treasury.total_quotas_invalid");
    }

    [Fact]
    public async Task TryHandleAsync_ShouldReturn400ProblemDetails_ForBadHttpRequestException()
    {
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(logger, environment);

        var (context, bodyStream) = CreateHttpContext("/api/v1/partners");
        var exception = new BadHttpRequestException("Failed to read parameter");

        var handled = await handler.TryHandleAsync(context, exception, CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status400BadRequest);

        var problem = await DeserializeProblemDetailsAsync(bodyStream);
        problem.Status.ShouldBe(StatusCodes.Status400BadRequest);
        problem.Title.ShouldBe("Bad Request");
        problem.Detail.ShouldBe("The request payload is invalid.");
    }

    [Fact]
    public async Task TryHandleAsync_ShouldSanitize500ProblemDetails_InProduction()
    {
        var logger = Substitute.For<ILogger<GlobalExceptionHandler>>();
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns(Environments.Production);
        var handler = new GlobalExceptionHandler(logger, environment);

        var (context, bodyStream) = CreateHttpContext("/api/v1/partners");
        var exception = new InvalidOperationException("Sensitive database details");

        var handled = await handler.TryHandleAsync(context, exception, CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status500InternalServerError);

        var problem = await DeserializeProblemDetailsAsync(bodyStream);
        problem.Status.ShouldBe(StatusCodes.Status500InternalServerError);
        problem.Detail.ShouldNotBeNull();
        problem.Detail.ShouldNotContain("Sensitive database details");
        problem.Extensions.ShouldContainKey("traceId");
    }

    private static (DefaultHttpContext Context, MemoryStream Body) CreateHttpContext(string path)
    {
        var body = new MemoryStream();
        var context = new DefaultHttpContext
        {
            TraceIdentifier = "trace-123"
        };
        context.Request.Method = HttpMethods.Post;
        context.Request.Path = path;
        context.Response.Body = body;
        return (context, body);
    }

    private static async Task<ProblemDetails> DeserializeProblemDetailsAsync(MemoryStream stream)
    {
        stream.Position = 0;
        var problem = await JsonSerializer.DeserializeAsync<ProblemDetails>(stream);
        problem.ShouldNotBeNull();
        return problem;
    }
}
