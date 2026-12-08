using System.Data;
using System.Data.Common;
using System.Text;
using Dapper;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Ports;
using Partnership.Application.Partners.Queries.GetPartners;
using Partnership.Domain.Partners;

namespace Partnership.Infrastructure.Persistence.Repositories;

public sealed class DapperPartnerReadRepository(IDbConnection dbConnection) : IPartnerReadRepository
{
    private const string SelectColumns = """
        p.id AS Id,
        pe.name AS Name,
        pe.tax_id AS TaxId,
        pe.email AS Email,
        p.tier AS Tier,
        p.status AS Status,
        p.created_at AS CreatedAt,
        p.updated_at AS UpdatedAt,
        p.user_id AS UserId,
        pe.id AS PersonId
        """;

    private const string FromJoins = """
        FROM partners p
        INNER JOIN partnership_users u ON u."Id" = p.user_id
        INNER JOIN people pe ON pe.id = u.person_id
        """;

    public async Task<PartnerDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        await EnsureOpenAsync(cancellationToken);

        const string sql = $"""
            SELECT {SelectColumns}
            {FromJoins}
            WHERE p.id = @Id
              AND p.deleted_at IS NULL
              AND pe.deleted_at IS NULL;
            """;

        var command = new CommandDefinition(
            sql,
            new { Id = id },
            cancellationToken: cancellationToken);

        var row = await dbConnection.QuerySingleOrDefaultAsync<PartnerRow>(command);
        return row?.ToDto();
    }

    public async Task<PagedResult<PartnerDto>> GetPagedAsync(
        GetPartnersFilter filter,
        CancellationToken cancellationToken)
    {
        await EnsureOpenAsync(cancellationToken);

        var whereBuilder = new StringBuilder("WHERE p.deleted_at IS NULL AND pe.deleted_at IS NULL");
        var parameters = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            whereBuilder.Append(
                " AND (pe.name ILIKE @SearchPattern OR pe.email ILIKE @SearchPattern OR pe.tax_id ILIKE @SearchPattern)");
            parameters.Add("SearchPattern", $"%{filter.Search.Trim()}%");
        }

        if (filter.Tier.HasValue)
        {
            whereBuilder.Append(" AND p.tier = @Tier");
            parameters.Add("Tier", filter.Tier.Value.ToString());
        }

        if (filter.Status.HasValue)
        {
            whereBuilder.Append(" AND p.status = @Status");
            parameters.Add("Status", filter.Status.Value.ToString());
        }

        var whereClause = whereBuilder.ToString();
        var countSql = $"""
            SELECT COUNT(*)
            {FromJoins}
            {whereClause};
            """;
        var countCommand = new CommandDefinition(
            countSql,
            parameters,
            cancellationToken: cancellationToken);

        var totalCount = await dbConnection.ExecuteScalarAsync<int>(countCommand);
        if (totalCount == 0)
        {
            return PagedResult<PartnerDto>.Create([], filter.Page, filter.PageSize, 0);
        }

        parameters.Add("Limit", filter.PageSize);
        parameters.Add("Offset", (filter.Page - 1) * filter.PageSize);

        var itemsSql = $"""
            SELECT {SelectColumns}
            {FromJoins}
            {whereClause}
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT @Limit OFFSET @Offset;
            """;

        var itemsCommand = new CommandDefinition(
            itemsSql,
            parameters,
            cancellationToken: cancellationToken);

        var rows = await dbConnection.QueryAsync<PartnerRow>(itemsCommand);
        var items = rows.Select(row => row.ToDto()).ToList();

        return PagedResult<PartnerDto>.Create(items, filter.Page, filter.PageSize, totalCount);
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
        public Guid UserId { get; init; }
        public Guid PersonId { get; init; }

        public PartnerDto ToDto() => new(
            Id,
            Name,
            TaxId,
            Email,
            Enum.Parse<PartnerTier>(Tier, ignoreCase: false),
            Enum.Parse<PartnerStatus>(Status, ignoreCase: false),
            CreatedAt,
            UpdatedAt,
            UserId,
            PersonId);
    }
}
