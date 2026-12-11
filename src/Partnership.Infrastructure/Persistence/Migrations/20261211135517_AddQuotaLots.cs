using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddQuotaLots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_company_equities_total",
                table: "company_equities");

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                table: "company_equities",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.CreateTable(
                name: "quota_lots",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    partner_id = table.Column<Guid>(type: "uuid", nullable: true),
                    total_quotas = table.Column<long>(type: "bigint", nullable: false),
                    available_quotas = table.Column<long>(type: "bigint", nullable: false),
                    locked_quotas = table.Column<long>(type: "bigint", nullable: false),
                    in_negotiation_quotas = table.Column<long>(type: "bigint", nullable: false),
                    unit_accounting_value = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    acquisition_date = table.Column<DateOnly>(type: "date", nullable: false),
                    origin = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    notes = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_quota_lots", x => x.id);
                    table.CheckConstraint("ck_quota_lots_balance", "available_quotas + locked_quotas + in_negotiation_quotas = total_quotas");
                    table.CheckConstraint("ck_quota_lots_non_negative", "total_quotas >= 0 AND available_quotas >= 0 AND locked_quotas >= 0 AND in_negotiation_quotas >= 0");
                    table.CheckConstraint("ck_quota_lots_origin", "origin IN ('Founding', 'CapitalIncrease', 'Buyback', 'Adjustment', 'Other')");
                    table.CheckConstraint("ck_quota_lots_owner_partner", "(owner_type = 'Treasury' AND partner_id IS NULL) OR (owner_type = 'Partner' AND partner_id IS NOT NULL)");
                    table.CheckConstraint("ck_quota_lots_owner_type", "owner_type IN ('Treasury', 'Partner')");
                    table.CheckConstraint("ck_quota_lots_status", "status IN ('Active', 'Exhausted', 'Cancelled')");
                    table.CheckConstraint("ck_quota_lots_unit_value", "unit_accounting_value >= 0");
                    table.ForeignKey(
                        name: "FK_quota_lots_partners_partner_id",
                        column: x => x.partner_id,
                        principalTable: "partners",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_company_equities_total",
                table: "company_equities",
                sql: "total_authorized >= 0");

            migrationBuilder.CreateIndex(
                name: "ix_quota_lots_owner_status",
                table: "quota_lots",
                columns: new[] { "owner_type", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_quota_lots_partner_id",
                table: "quota_lots",
                column: "partner_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "quota_lots");

            migrationBuilder.DropCheckConstraint(
                name: "ck_company_equities_total",
                table: "company_equities");

            migrationBuilder.DropColumn(
                name: "xmin",
                table: "company_equities");

            migrationBuilder.AddCheckConstraint(
                name: "ck_company_equities_total",
                table: "company_equities",
                sql: "total_authorized > 0");
        }
    }
}
