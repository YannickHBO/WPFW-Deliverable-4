using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class PublishActivitiesAndRunPurpose : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "IsHidden",
                table: "Activities",
                newName: "IsPublished");

            // "Hidden" turned into "published": the old values mean the opposite. Nothing is public until I publish it.
            migrationBuilder.Sql("UPDATE Activities SET IsPublished = 0");

            migrationBuilder.AddColumn<string>(
                name: "Purpose",
                table: "Activities",
                type: "varchar(40)",
                unicode: false,
                maxLength: 40,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Purpose",
                table: "Activities");

            // Back to "hidden": what was published is visible again, everything else hidden.
            migrationBuilder.Sql("UPDATE Activities SET IsPublished = CASE WHEN IsPublished = 1 THEN 0 ELSE 1 END");

            migrationBuilder.RenameColumn(
                name: "IsPublished",
                table: "Activities",
                newName: "IsHidden");
        }
    }
}
