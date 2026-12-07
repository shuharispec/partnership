using NSubstitute;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Ports;
using Partnership.Application.CapTable.Queries.GetCapTableSummary;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class CapTableQueryHandlerTests
{
    [Fact]
    public async Task GetCapTableSummaryQueryHandler_ShouldReturnSummaryFromReadRepository()
    {
        var expected = new CapTableSummaryDto(
            TotalAuthorized: 100_000,
            InTreasury: 35_000,
            Distributed: 65_000,
            Entries:
            [
                new CapTableEntryDto(Guid.NewGuid(), "Ana Paula Mendes", "Ativo", 25_000, 25.00m, "Active")
            ]);

        var readRepository = Substitute.For<ICapTableReadRepository>();
        readRepository.GetSummaryAsync(Arg.Any<CancellationToken>()).Returns(expected);

        var handler = new GetCapTableSummaryQueryHandler(readRepository);

        var result = await handler.HandleAsync(new GetCapTableSummaryQuery(), CancellationToken.None);

        result.ShouldBe(expected);
        await readRepository.Received(1).GetSummaryAsync(Arg.Any<CancellationToken>());
    }
}
