using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CleanOrphanPartnerRoles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                -- Ensure NewUser role exists
                INSERT INTO "AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp")
                SELECT gen_random_uuid(), 'NewUser', 'NEWUSER', gen_random_uuid()::text
                WHERE NOT EXISTS (SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName" = 'NEWUSER');

                -- Remove orphan Partner role from users without an active partners row
                DELETE FROM "AspNetUserRoles" ur
                USING "AspNetRoles" r
                WHERE ur."RoleId" = r."Id"
                  AND r."NormalizedName" = 'PARTNER'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM partners p
                      WHERE p.user_id = ur."UserId"
                        AND p.deleted_at IS NULL
                  );

                -- Ensure any user with neither Admin nor Partner role holds NewUser
                INSERT INTO "AspNetUserRoles" ("UserId", "RoleId")
                SELECT u."Id", r_new."Id"
                FROM partnership_users u
                CROSS JOIN "AspNetRoles" r_new
                WHERE r_new."NormalizedName" = 'NEWUSER'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM "AspNetUserRoles" ur
                      INNER JOIN "AspNetRoles" r ON r."Id" = ur."RoleId"
                      WHERE ur."UserId" = u."Id"
                        AND r."NormalizedName" IN ('ADMIN', 'PARTNER', 'NEWUSER')
                  );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Intentionally no-op: orphan Partner roles should not be restored on rollback.
        }
    }
}
