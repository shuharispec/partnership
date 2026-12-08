using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPeopleAndPartnerShipUsers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserClaims_AspNetUsers_UserId",
                table: "AspNetUserClaims");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserLogins_AspNetUsers_UserId",
                table: "AspNetUserLogins");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserRoles_AspNetUsers_UserId",
                table: "AspNetUserRoles");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserTokens_AspNetUsers_UserId",
                table: "AspNetUserTokens");

            migrationBuilder.DropIndex(
                name: "ux_partners_tax_id_active",
                table: "partners");

            migrationBuilder.DropIndex(
                name: "IX_adhesion_requests_campaign_id_user_id_status",
                table: "adhesion_requests");

            migrationBuilder.DropPrimaryKey(
                name: "PK_AspNetUsers",
                table: "AspNetUsers");

            migrationBuilder.RenameTable(
                name: "AspNetUsers",
                newName: "partnership_users");

            migrationBuilder.AddPrimaryKey(
                name: "PK_partnership_users",
                table: "partnership_users",
                column: "Id");

            migrationBuilder.CreateTable(
                name: "people",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    tax_id = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    deleted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_people", x => x.id);
                });

            migrationBuilder.AddColumn<Guid>(
                name: "person_id",
                table: "partnership_users",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "user_id",
                table: "partners",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "partner_id",
                table: "adhesion_requests",
                type: "uuid",
                nullable: true);

            migrationBuilder.Sql("""
                -- 1. Migrate existing partners' personal data into people
                INSERT INTO people (id, name, tax_id, email, created_at, updated_at, deleted_at)
                SELECT p.id, p.name, p.tax_id, LOWER(p.email), p.created_at, p.updated_at, p.deleted_at
                FROM partners p
                ON CONFLICT (id) DO NOTHING;

                -- 2. Create people rows for any existing partnership_users without a matching email
                INSERT INTO people (id, name, tax_id, email, created_at, updated_at, deleted_at)
                SELECT
                    u."Id",
                    COALESCE(NULLIF(TRIM(u."FullName"), ''), u."Email", u."UserName", 'User'),
                    'LEGACY' || UPPER(SUBSTR(REPLACE(u."Id"::text, '-', ''), 1, 16)),
                    LOWER(COALESCE(u."Email", u."UserName", u."Id"::text || '@partnership.local')),
                    NOW(),
                    NOW(),
                    NULL
                FROM partnership_users u
                WHERE NOT EXISTS (
                    SELECT 1 FROM people pe
                    WHERE LOWER(pe.email) = LOWER(COALESCE(u."Email", u."UserName", ''))
                      AND pe.deleted_at IS NULL
                );

                -- 3. Link partnership_users.person_id
                UPDATE partnership_users u
                SET person_id = pe.id
                FROM people pe
                WHERE u.person_id IS NULL
                  AND LOWER(pe.email) = LOWER(COALESCE(u."Email", u."UserName", ''));

                -- 4. Provision partnership_users rows for any partners that do not have a user yet
                INSERT INTO partnership_users (
                    "Id", "UserName", "NormalizedUserName", "Email", "NormalizedEmail",
                    "EmailConfirmed", "PasswordHash", "SecurityStamp", "ConcurrencyStamp",
                    "PhoneNumberConfirmed", "TwoFactorEnabled", "LockoutEnabled", "AccessFailedCount",
                    "FullName", person_id
                )
                SELECT
                    pe.id,
                    pe.email,
                    UPPER(pe.email),
                    pe.email,
                    UPPER(pe.email),
                    TRUE,
                    NULL,
                    UPPER(REPLACE(gen_random_uuid()::text, '-', '')),
                    gen_random_uuid()::text,
                    FALSE,
                    FALSE,
                    TRUE,
                    0,
                    pe.name,
                    pe.id
                FROM people pe
                INNER JOIN partners p ON p.id = pe.id
                WHERE NOT EXISTS (
                    SELECT 1 FROM partnership_users u WHERE u.person_id = pe.id
                );

                -- 5. Link partners.user_id
                UPDATE partners p
                SET user_id = u."Id"
                FROM partnership_users u
                INNER JOIN people pe ON pe.id = u.person_id
                WHERE p.user_id IS NULL
                  AND (pe.id = p.id OR LOWER(pe.email) = LOWER(p.email));

                -- 6. Link adhesion_requests.partner_id
                UPDATE adhesion_requests ar
                SET partner_id = p.id
                FROM partners p
                INNER JOIN partnership_users u ON u."Id" = p.user_id
                INNER JOIN people pe ON pe.id = u.person_id
                WHERE ar.partner_id IS NULL
                  AND LOWER(pe.email) = LOWER(ar.user_id);

                DELETE FROM adhesion_requests WHERE partner_id IS NULL;

                -- 7. Rename Operator role to Partner if present
                UPDATE "AspNetRoles"
                SET "Name" = 'Partner', "NormalizedName" = 'PARTNER'
                WHERE "NormalizedName" = 'OPERATOR'
                  AND NOT EXISTS (SELECT 1 FROM "AspNetRoles" r WHERE r."NormalizedName" = 'PARTNER');
                """);

            migrationBuilder.AlterColumn<Guid>(
                name: "person_id",
                table: "partnership_users",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "user_id",
                table: "partners",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "partner_id",
                table: "adhesion_requests",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.DropColumn(
                name: "email",
                table: "partners");

            migrationBuilder.DropColumn(
                name: "name",
                table: "partners");

            migrationBuilder.DropColumn(
                name: "tax_id",
                table: "partners");

            migrationBuilder.DropColumn(
                name: "user_id",
                table: "adhesion_requests");

            migrationBuilder.CreateIndex(
                name: "ux_partners_user_id_active",
                table: "partners",
                column: "user_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_adhesion_requests_campaign_id_partner_id_status",
                table: "adhesion_requests",
                columns: new[] { "campaign_id", "partner_id", "status" });

            migrationBuilder.CreateIndex(
                name: "IX_adhesion_requests_partner_id",
                table: "adhesion_requests",
                column: "partner_id");

            migrationBuilder.CreateIndex(
                name: "ux_partnership_users_person_id",
                table: "partnership_users",
                column: "person_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_people_email_active",
                table: "people",
                column: "email",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "ux_people_tax_id_active",
                table: "people",
                column: "tax_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_adhesion_requests_partners_partner_id",
                table: "adhesion_requests",
                column: "partner_id",
                principalTable: "partners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserClaims_partnership_users_UserId",
                table: "AspNetUserClaims",
                column: "UserId",
                principalTable: "partnership_users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserLogins_partnership_users_UserId",
                table: "AspNetUserLogins",
                column: "UserId",
                principalTable: "partnership_users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserRoles_partnership_users_UserId",
                table: "AspNetUserRoles",
                column: "UserId",
                principalTable: "partnership_users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserTokens_partnership_users_UserId",
                table: "AspNetUserTokens",
                column: "UserId",
                principalTable: "partnership_users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_partners_partnership_users_user_id",
                table: "partners",
                column: "user_id",
                principalTable: "partnership_users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_partnership_users_people_person_id",
                table: "partnership_users",
                column: "person_id",
                principalTable: "people",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_adhesion_requests_partners_partner_id",
                table: "adhesion_requests");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserClaims_partnership_users_UserId",
                table: "AspNetUserClaims");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserLogins_partnership_users_UserId",
                table: "AspNetUserLogins");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserRoles_partnership_users_UserId",
                table: "AspNetUserRoles");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUserTokens_partnership_users_UserId",
                table: "AspNetUserTokens");

            migrationBuilder.DropForeignKey(
                name: "FK_partners_partnership_users_user_id",
                table: "partners");

            migrationBuilder.DropForeignKey(
                name: "FK_partnership_users_people_person_id",
                table: "partnership_users");

            migrationBuilder.DropTable(
                name: "people");

            migrationBuilder.DropIndex(
                name: "ux_partners_user_id_active",
                table: "partners");

            migrationBuilder.DropIndex(
                name: "IX_adhesion_requests_campaign_id_partner_id_status",
                table: "adhesion_requests");

            migrationBuilder.DropIndex(
                name: "IX_adhesion_requests_partner_id",
                table: "adhesion_requests");

            migrationBuilder.DropPrimaryKey(
                name: "PK_partnership_users",
                table: "partnership_users");

            migrationBuilder.DropIndex(
                name: "ux_partnership_users_person_id",
                table: "partnership_users");

            migrationBuilder.DropColumn(
                name: "user_id",
                table: "partners");

            migrationBuilder.DropColumn(
                name: "partner_id",
                table: "adhesion_requests");

            migrationBuilder.DropColumn(
                name: "person_id",
                table: "partnership_users");

            migrationBuilder.RenameTable(
                name: "partnership_users",
                newName: "AspNetUsers");

            migrationBuilder.AddColumn<string>(
                name: "email",
                table: "partners",
                type: "character varying(254)",
                maxLength: 254,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "name",
                table: "partners",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "tax_id",
                table: "partners",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "user_id",
                table: "adhesion_requests",
                type: "character varying(256)",
                maxLength: 256,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddPrimaryKey(
                name: "PK_AspNetUsers",
                table: "AspNetUsers",
                column: "Id");

            migrationBuilder.CreateIndex(
                name: "ux_partners_tax_id_active",
                table: "partners",
                column: "tax_id",
                unique: true,
                filter: "deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_adhesion_requests_campaign_id_user_id_status",
                table: "adhesion_requests",
                columns: new[] { "campaign_id", "user_id", "status" });

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserClaims_AspNetUsers_UserId",
                table: "AspNetUserClaims",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserLogins_AspNetUsers_UserId",
                table: "AspNetUserLogins",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserRoles_AspNetUsers_UserId",
                table: "AspNetUserRoles",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUserTokens_AspNetUsers_UserId",
                table: "AspNetUserTokens",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
