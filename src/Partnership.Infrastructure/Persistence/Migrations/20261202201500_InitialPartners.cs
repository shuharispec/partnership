using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Partnership.Infrastructure.Persistence.Migrations;

/// <inheritdoc />
public partial class InitialPartners : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "partners",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                tax_id = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: false),
                tier = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                deleted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_partners", x => x.id);
                table.CheckConstraint("ck_partners_status", "status IN ('Pending', 'Active', 'Suspended')");
                table.CheckConstraint("ck_partners_tier", "tier IN ('Bronze', 'Silver', 'Gold')");
            });

        migrationBuilder.CreateIndex(
            name: "ix_partners_status_tier",
            table: "partners",
            columns: new[] { "status", "tier" },
            filter: "deleted_at IS NULL");

        migrationBuilder.CreateIndex(
            name: "ux_partners_tax_id_active",
            table: "partners",
            column: "tax_id",
            unique: true,
            filter: "deleted_at IS NULL");

        migrationBuilder.Sql(
            """
            CREATE UNIQUE INDEX ux_partners_email_active
                ON partners (LOWER(email))
                WHERE deleted_at IS NULL;
            """);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("DROP INDEX IF EXISTS ux_partners_email_active;");
        migrationBuilder.DropTable(name: "partners");
    }
}
