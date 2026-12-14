using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddQuotaLotParentLineage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "parent_lot_id",
                table: "quota_lots",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_quota_lots_parent_lot_id",
                table: "quota_lots",
                column: "parent_lot_id");

            migrationBuilder.AddForeignKey(
                name: "FK_quota_lots_quota_lots_parent_lot_id",
                table: "quota_lots",
                column: "parent_lot_id",
                principalTable: "quota_lots",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_quota_lots_quota_lots_parent_lot_id",
                table: "quota_lots");

            migrationBuilder.DropIndex(
                name: "ix_quota_lots_parent_lot_id",
                table: "quota_lots");

            migrationBuilder.DropColumn(
                name: "parent_lot_id",
                table: "quota_lots");
        }
    }
}
