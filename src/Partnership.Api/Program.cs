using System.Data;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Partnership.Api.Data;
using Partnership.Api.Endpoints;
using Partnership.Api.Middleware;
using Partnership.Api.Services;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Database connection string 'ConnectionStrings__Default' is missing or empty.");
}

// Scoped persistence services: EF Core for writes, Dapper IDbConnection for reads
builder.Services.AddDbContext<PartnershipDbContext>(options =>
    options.UseNpgsql(connectionString));
builder.Services.AddScoped<IDbConnection>(_ => new NpgsqlConnection(connectionString));

// CQRS-lite Partner services
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<IPartnerWriteService, PartnerWriteService>();
builder.Services.AddScoped<IPartnerReadService, PartnerReadService>();

// JSON string enum serialization for Minimal APIs & OpenAPI schemas
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.Configure<JsonOptions>(options =>
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Centralized RFC 7807 ProblemDetails error handling
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// Health checks (/health/live and /health/ready)
builder.Services.AddHealthChecks()
    .AddNpgSql(connectionString, name: "postgresql", tags: ["ready"]);

// OpenAPI + Scalar interactive documentation
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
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
