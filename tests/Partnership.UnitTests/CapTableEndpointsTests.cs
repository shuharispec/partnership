using Microsoft.AspNetCore.Http.HttpResults;
using NSubstitute;
using Partnership.Api.Endpoints;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Queries.GetCapTableSummary;
using Partnership.Application.Common.CQRS;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests;

public sealed class CapTableEndpointsTests
{
    [Fact]
    public async Task GetSummaryAsync_ShouldReturn200OkWithSummaryDto()
    {
        var expected = new CapTableSummaryDto(
            TotalAuthorized: 100_000,
            InTreasury: 35_000,
            Distributed: 65_000,
            Entries:
            [
                new CapTableEntryDto(Guid.NewGuid(), "Ana Paula Mendes", "Ativo", 25_000, 25.00m, "Active")
            ]);

        var handler = Substitute.For<IQueryHandler<GetCapTableSummaryQuery, CapTableSummaryDto>>();
        using var cts = new CancellationTokenSource();
        handler.HandleAsync(Arg.Any<GetCapTableSummaryQuery>(), cts.Token).Returns(expected);

        var result = await CapTableEndpoints.GetSummaryAsync(handler, cts.Token);

        var ok = result.ShouldBeOfType<Ok<CapTableSummaryDto>>();
        ok.Value.ShouldBe(expected);
    }
}
