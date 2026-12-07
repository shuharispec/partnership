using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCapTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cap_table_entries",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    partner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    partner_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    quotas = table.Column<long>(type: "bigint", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cap_table_entries", x => x.id);
                    table.CheckConstraint("ck_cap_table_entries_partner_type", "partner_type IN ('Ativo', 'Eletivo')");
                    table.CheckConstraint("ck_cap_table_entries_quotas", "quotas >= 0");
                    table.ForeignKey(
                        name: "FK_cap_table_entries_partners_partner_id",
                        column: x => x.partner_id,
                        principalTable: "partners",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "company_equities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    total_authorized = table.Column<long>(type: "bigint", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_equities", x => x.id);
                    table.CheckConstraint("ck_company_equities_total", "total_authorized > 0");
                });

            migrationBuilder.CreateIndex(
                name: "ix_cap_table_entries_partner_id",
                table: "cap_table_entries",
                column: "partner_id",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "cap_table_entries");

            migrationBuilder.DropTable(
                name: "company_equities");
        }
    }
}
