using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCampaignLotBinding : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "campaign_lots",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    campaign_id = table.Column<Guid>(type: "uuid", nullable: false),
                    quota_lot_id = table.Column<Guid>(type: "uuid", nullable: false),
                    allocated_quotas = table.Column<long>(type: "bigint", nullable: false),
                    consumed_quotas = table.Column<long>(type: "bigint", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_campaign_lots", x => x.id);
                    table.ForeignKey(
                        name: "FK_campaign_lots_campaigns_campaign_id",
                        column: x => x.campaign_id,
                        principalTable: "campaigns",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_campaign_lots_quota_lots_quota_lot_id",
                        column: x => x.quota_lot_id,
                        principalTable: "quota_lots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_campaign_lots_quota_lot_id",
                table: "campaign_lots",
                column: "quota_lot_id");

            migrationBuilder.CreateIndex(
                name: "ux_campaign_lots_campaign_id_quota_lot_id",
                table: "campaign_lots",
                columns: new[] { "campaign_id", "quota_lot_id" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "campaign_lots");
        }
    }
}
