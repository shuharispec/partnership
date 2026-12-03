using Partnership.Application;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class ApplicationArchitectureTests
{
    private static readonly string[] ForbiddenPrefixes =
    [
        "Microsoft.EntityFrameworkCore",
        "Microsoft.AspNetCore",
        "Npgsql",
        "Dapper",
        "Partnership.Api",
        "Partnership.Infrastructure"
    ];

    [Fact]
    public void ApplicationAssembly_ShouldHaveZeroInfrastructureOrWebDependencies()
    {
        var referencedAssemblies = typeof(DependencyInjection).Assembly
            .GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .ToArray();

        foreach (var forbidden in ForbiddenPrefixes)
        {
            referencedAssemblies.ShouldNotContain(
                assembly => assembly.StartsWith(forbidden, StringComparison.OrdinalIgnoreCase),
                $"Partnership.Application must not reference '{forbidden}'.");
        }
    }
}
