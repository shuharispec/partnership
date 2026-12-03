using Partnership.Api.Endpoints;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class ApiArchitectureTests
{
    private static readonly string[] ForbiddenDirectDependencies =
    [
        "Dapper",
        "Npgsql",
        "Microsoft.EntityFrameworkCore"
    ];

    [Fact]
    public void ApiAssembly_ShouldNotDirectlyReferencePersistenceLibraries()
    {
        var referencedAssemblies = typeof(PartnerEndpoints).Assembly
            .GetReferencedAssemblies()
            .Select(name => name.Name ?? string.Empty)
            .ToArray();

        foreach (var forbidden in ForbiddenDirectDependencies)
        {
            referencedAssemblies.ShouldNotContain(
                assembly => assembly.StartsWith(forbidden, StringComparison.OrdinalIgnoreCase),
                $"Partnership.Api must stay thin and not directly reference '{forbidden}'.");
        }
    }
}
