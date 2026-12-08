using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class BackfillPartnerUserRoles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO "AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp")
                SELECT gen_random_uuid(), 'Partner', 'PARTNER', gen_random_uuid()::text
                WHERE NOT EXISTS (
                    SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName" = 'PARTNER'
                );

                INSERT INTO "AspNetUserRoles" ("UserId", "RoleId")
                SELECT p.user_id, r."Id"
                FROM partners p
                CROSS JOIN "AspNetRoles" r
                WHERE p.deleted_at IS NULL
                  AND r."NormalizedName" = 'PARTNER'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM "AspNetUserRoles" ur
                      WHERE ur."UserId" = p.user_id
                        AND ur."RoleId" = r."Id"
                  );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Intentionally no-op: removing Partner roles on rollback could strip legitimately promoted partners.
        }
    }
}
