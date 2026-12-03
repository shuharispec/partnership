using Partnership.Domain.Partners;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Domain;

public sealed class DomainArchitectureTests
{
    private static readonly string[] ForbiddenPrefixes =
    [
        "Microsoft.EntityFrameworkCore",
        "Microsoft.AspNetCore",
        "Npgsql",
        "Dapper",
        "Partnership.Api",
        "Partnership.Application",
        "Partnership.Infrastructure"
    ];

    [Fact]
    public void DomainAssembly_ShouldHaveZeroInfrastructureOrFrameworkDependencies()
    {
        var referencedAssemblies = typeof(Partner).Assembly
            .GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .ToArray();

        foreach (var forbidden in ForbiddenPrefixes)
        {
            referencedAssemblies.ShouldNotContain(
                assembly => assembly.StartsWith(forbidden, StringComparison.OrdinalIgnoreCase),
                $"Partnership.Domain must not reference '{forbidden}'.");
        }
    }
}
