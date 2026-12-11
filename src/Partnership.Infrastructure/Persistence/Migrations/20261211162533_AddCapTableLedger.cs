using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCapTableLedger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cap_table_ledger_entries",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    sequence_number = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    event_type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    effective_date = table.Column<DateOnly>(type: "date", nullable: true),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    actor_display_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    source_lot_id = table.Column<Guid>(type: "uuid", nullable: true),
                    target_lot_id = table.Column<Guid>(type: "uuid", nullable: true),
                    partner_id = table.Column<Guid>(type: "uuid", nullable: true),
                    quantity = table.Column<long>(type: "bigint", nullable: false),
                    unit_value = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: true),
                    reference_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    reference_id = table.Column<Guid>(type: "uuid", nullable: true),
                    notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    total_authorized_before = table.Column<long>(type: "bigint", nullable: false),
                    in_treasury_before = table.Column<long>(type: "bigint", nullable: false),
                    distributed_before = table.Column<long>(type: "bigint", nullable: false),
                    total_authorized_after = table.Column<long>(type: "bigint", nullable: false),
                    in_treasury_after = table.Column<long>(type: "bigint", nullable: false),
                    distributed_after = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cap_table_ledger_entries", x => x.id);
                    table.CheckConstraint("ck_cap_table_ledger_balance_after", "in_treasury_after + distributed_after = total_authorized_after");
                    table.CheckConstraint("ck_cap_table_ledger_balance_before", "in_treasury_before + distributed_before = total_authorized_before");
                    table.CheckConstraint("ck_cap_table_ledger_event_type", "event_type IN ('Intake', 'WriteOff', 'AdhesionAllocation', 'Transfer', 'Split')");
                    table.CheckConstraint("ck_cap_table_ledger_non_negative_after", "total_authorized_after >= 0 AND in_treasury_after >= 0 AND distributed_after >= 0");
                    table.CheckConstraint("ck_cap_table_ledger_non_negative_before", "total_authorized_before >= 0 AND in_treasury_before >= 0 AND distributed_before >= 0");
                    table.CheckConstraint("ck_cap_table_ledger_quantity", "quantity > 0");
                    table.CheckConstraint("ck_cap_table_ledger_unit_value", "unit_value IS NULL OR unit_value >= 0");
                    table.ForeignKey(
                        name: "FK_cap_table_ledger_entries_partners_partner_id",
                        column: x => x.partner_id,
                        principalTable: "partners",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cap_table_ledger_entries_quota_lots_source_lot_id",
                        column: x => x.source_lot_id,
                        principalTable: "quota_lots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_cap_table_ledger_entries_quota_lots_target_lot_id",
                        column: x => x.target_lot_id,
                        principalTable: "quota_lots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_cap_table_ledger_entries_source_lot_id",
                table: "cap_table_ledger_entries",
                column: "source_lot_id");

            migrationBuilder.CreateIndex(
                name: "IX_cap_table_ledger_entries_target_lot_id",
                table: "cap_table_ledger_entries",
                column: "target_lot_id");

            migrationBuilder.CreateIndex(
                name: "ix_cap_table_ledger_event_type_occurred",
                table: "cap_table_ledger_entries",
                columns: new[] { "event_type", "occurred_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_cap_table_ledger_occurred_seq",
                table: "cap_table_ledger_entries",
                columns: new[] { "occurred_at", "sequence_number" },
                descending: new bool[0]);

            migrationBuilder.CreateIndex(
                name: "ix_cap_table_ledger_partner_occurred",
                table: "cap_table_ledger_entries",
                columns: new[] { "partner_id", "occurred_at" },
                descending: new[] { false, true });

            migrationBuilder.CreateIndex(
                name: "ix_cap_table_ledger_reference",
                table: "cap_table_ledger_entries",
                columns: new[] { "reference_type", "reference_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "cap_table_ledger_entries");
        }
    }
}
