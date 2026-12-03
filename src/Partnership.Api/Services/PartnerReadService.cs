using System.Data;
using System.Data.Common;
using System.Text;
using Dapper;
using Partnership.Api.Contracts;
using Partnership.Domain.Partners;

namespace Partnership.Api.Services;

public sealed class PartnerReadService(IDbConnection dbConnection) : IPartnerReadService
{
    private const string SelectColumns = """
        id AS Id,
        name AS Name,
        tax_id AS TaxId,
        email AS Email,
        tier AS Tier,
        status AS Status,
        created_at AS CreatedAt,
        updated_at AS UpdatedAt
        """;

    public async Task<PartnerResponse?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        await EnsureOpenAsync(cancellationToken);

        const string sql = $"""
            SELECT {SelectColumns}
            FROM partners
            WHERE id = @Id
              AND deleted_at IS NULL;
            """;

        var command = new CommandDefinition(
            sql,
            new { Id = id },
            cancellationToken: cancellationToken);

        var row = await dbConnection.QuerySingleOrDefaultAsync<PartnerRow>(command);
        return row?.ToResponse();
    }

    public async Task<PagedResponse<PartnerResponse>> GetPagedAsync(
        PartnerListQuery query,
        CancellationToken cancellationToken)
    {
        await EnsureOpenAsync(cancellationToken);

        var whereBuilder = new StringBuilder("WHERE deleted_at IS NULL");
        var parameters = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            whereBuilder.Append(
                " AND (name ILIKE @SearchPattern OR email ILIKE @SearchPattern OR tax_id ILIKE @SearchPattern)");
            parameters.Add("SearchPattern", $"%{query.Search.Trim()}%");
        }

        if (query.Tier.HasValue)
        {
            whereBuilder.Append(" AND tier = @Tier");
            parameters.Add("Tier", query.Tier.Value.ToString());
        }

        if (query.Status.HasValue)
        {
            whereBuilder.Append(" AND status = @Status");
            parameters.Add("Status", query.Status.Value.ToString());
        }

        var whereClause = whereBuilder.ToString();
        var countSql = $"SELECT COUNT(*) FROM partners {whereClause};";
        var countCommand = new CommandDefinition(
            countSql,
            parameters,
            cancellationToken: cancellationToken);

        var totalCount = await dbConnection.ExecuteScalarAsync<int>(countCommand);
        if (totalCount == 0)
        {
            return PagedResponse<PartnerResponse>.Create([], query.Page, query.PageSize, 0);
        }

        parameters.Add("Limit", query.PageSize);
        parameters.Add("Offset", (query.Page - 1) * query.PageSize);

        var itemsSql = $"""
            SELECT {SelectColumns}
            FROM partners
            {whereClause}
            ORDER BY created_at DESC, id DESC
            LIMIT @Limit OFFSET @Offset;
            """;

        var itemsCommand = new CommandDefinition(
            itemsSql,
            parameters,
            cancellationToken: cancellationToken);

        var rows = await dbConnection.QueryAsync<PartnerRow>(itemsCommand);
        var items = rows.Select(row => row.ToResponse()).ToList();

        return PagedResponse<PartnerResponse>.Create(items, query.Page, query.PageSize, totalCount);
    }

    private async Task EnsureOpenAsync(CancellationToken cancellationToken)
    {
        if (dbConnection.State == ConnectionState.Open)
        {
            return;
        }

        if (dbConnection is DbConnection asyncConnection)
        {
            await asyncConnection.OpenAsync(cancellationToken);
            return;
        }

        dbConnection.Open();
    }

    private sealed class PartnerRow
    {
        public Guid Id { get; init; }
        public string Name { get; init; } = string.Empty;
        public string TaxId { get; init; } = string.Empty;
        public string Email { get; init; } = string.Empty;
        public string Tier { get; init; } = string.Empty;
        public string Status { get; init; } = string.Empty;
        public DateTimeOffset CreatedAt { get; init; }
        public DateTimeOffset UpdatedAt { get; init; }

        public PartnerResponse ToResponse() => new(
            Id,
            Name,
            TaxId,
            Email,
            Enum.Parse<PartnerTier>(Tier, ignoreCase: false),
            Enum.Parse<PartnerStatus>(Status, ignoreCase: false),
            CreatedAt,
            UpdatedAt);
    }
}
