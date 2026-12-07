namespace Partnership.Application.CapTable.Ports;

public interface ICapTableReadRepository
{
    Task<CapTableSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default);
}
