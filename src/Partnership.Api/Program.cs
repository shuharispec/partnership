using System.Data;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Partnership.Api.Data;
using Partnership.Api.Data.Repositories;
using Partnership.Api.Endpoints;
using Partnership.Api.Health;
using Partnership.Api.Middleware;
using Partnership.Application;
using Partnership.Application.Partners.Ports;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Database connection string 'ConnectionStrings__Default' is missing or empty.");
}

// Shared NpgsqlDataSource + scoped persistence services: EF Core for writes, Dapper IDbConnection for reads
builder.Services.AddSingleton(_ => NpgsqlDataSource.Create(connectionString));
builder.Services.AddDbContext<PartnershipDbContext>((serviceProvider, options) =>
    options.UseNpgsql(serviceProvider.GetRequiredService<NpgsqlDataSource>()));
builder.Services.AddScoped<IDbConnection>(serviceProvider =>
    serviceProvider.GetRequiredService<NpgsqlDataSource>().CreateConnection());

// Application CQRS handlers, FluentValidation validators & persistence ports
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddApplication();
builder.Services.AddScoped<IPartnerRepository, EfPartnerRepository>();
builder.Services.AddScoped<IPartnerReadRepository, DapperPartnerReadRepository>();

// JSON string enum serialization for Minimal APIs & OpenAPI schemas
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.Configure<JsonOptions>(options =>
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Centralized RFC 7807 ProblemDetails error handling
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// Health checks (/health/live and /health/ready) - native pipeline, zero external dependencies
builder.Services.AddHealthChecks()
    .AddCheck<PostgresReadinessHealthCheck>("postgresql", tags: ["ready"]);

// OpenAPI + Scalar interactive documentation
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Configuration.GetValue<bool>("Database:ApplyMigrationsOnStartup"))
{
    await using var scope = app.Services.CreateAsyncScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<PartnershipDbContext>();
    await dbContext.Database.MigrateAsync();
}

app.UseExceptionHandler();

if (app.Environment.IsDevelopment() || app.Environment.IsStaging())
{
    app.UseSwagger(options =>
    {
        options.RouteTemplate = "openapi/{documentName}.json";
    });
    app.MapScalarApiReference(options =>
    {
        options.OpenApiRoutePattern = "/openapi/{documentName}.json";
    });
}

app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false
});

app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
});

app.MapPartnerEndpoints();

app.Run();

public partial class Program;
