using NSubstitute;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Ports;
using Partnership.Application.Partners.Queries.GetPartnerById;
using Partnership.Application.Partners.Queries.GetPartners;
using Partnership.Domain.Partners;
using Partnership.UnitTests.Builders;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class PartnerQueryHandlersTests
{
    [Fact]
    public async Task GetPartnerByIdQueryHandler_ShouldReturnDtoFromReadRepository()
    {
        var expected = PartnerDto.FromEntity(PartnerBuilder.Default().Build());
        var readRepository = Substitute.For<IPartnerReadRepository>();
        readRepository.GetByIdAsync(expected.Id, Arg.Any<CancellationToken>()).Returns(expected);

        var handler = new GetPartnerByIdQueryHandler(readRepository);

        var result = await handler.HandleAsync(new GetPartnerByIdQuery(expected.Id), CancellationToken.None);

        result.ShouldBe(expected);
    }

    [Fact]
    public async Task GetPartnersQueryHandler_ShouldForwardParsedFilterToReadRepository()
    {
        var dto = PartnerDto.FromEntity(PartnerBuilder.Default().WithTier(PartnerTier.Gold).Build());
        var expected = PagedResult<PartnerDto>.Create([dto], page: 1, pageSize: 20, totalCount: 1);
        var readRepository = Substitute.For<IPartnerReadRepository>();
        readRepository
            .GetPagedAsync(
                Arg.Is<GetPartnersFilter>(f =>
                    f.Search == "acme"
                    && f.Tier == PartnerTier.Gold
                    && f.Status == PartnerStatus.Active
                    && f.Page == 1
                    && f.PageSize == 20),
                Arg.Any<CancellationToken>())
            .Returns(expected);

        var handler = new GetPartnersQueryHandler(readRepository);
        var query = new GetPartnersQuery(Search: " acme ", Tier: "gold", Status: "active");

        var result = await handler.HandleAsync(query, CancellationToken.None);

        result.ShouldBe(expected);
    }
}
