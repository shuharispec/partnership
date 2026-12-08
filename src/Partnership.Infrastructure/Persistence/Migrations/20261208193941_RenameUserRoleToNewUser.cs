using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RenameUserRoleToNewUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                -- 1. Rename existing 'User' role to 'NewUser' (or create 'NewUser' if missing)
                UPDATE "AspNetRoles"
                SET "Name" = 'NewUser', "NormalizedName" = 'NEWUSER'
                WHERE "NormalizedName" = 'USER'
                  AND NOT EXISTS (SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName" = 'NEWUSER');

                INSERT INTO "AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp")
                SELECT gen_random_uuid(), 'NewUser', 'NEWUSER', gen_random_uuid()::text
                WHERE NOT EXISTS (SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName" = 'NEWUSER');

                -- 2. Strip 'NewUser' role from users who already hold 'Partner' or 'Admin'
                DELETE FROM "AspNetUserRoles" ur
                USING "AspNetRoles" r_new
                WHERE ur."RoleId" = r_new."Id"
                  AND r_new."NormalizedName" = 'NEWUSER'
                  AND EXISTS (
                      SELECT 1
                      FROM "AspNetUserRoles" ur2
                      INNER JOIN "AspNetRoles" r2 ON r2."Id" = ur2."RoleId"
                      WHERE ur2."UserId" = ur."UserId"
                        AND r2."NormalizedName" IN ('PARTNER', 'ADMIN')
                  );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE "AspNetRoles"
                SET "Name" = 'User', "NormalizedName" = 'USER'
                WHERE "NormalizedName" = 'NEWUSER'
                  AND NOT EXISTS (SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName" = 'USER');
                """);
        }
    }
}
