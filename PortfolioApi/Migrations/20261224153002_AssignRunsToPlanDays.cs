using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AssignRunsToPlanDays : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "PlanDayId",
                table: "Activities",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Activities_PlanDayId",
                table: "Activities",
                column: "PlanDayId");

            migrationBuilder.AddForeignKey(
                name: "FK_Activities_PlanDays_PlanDayId",
                table: "Activities",
                column: "PlanDayId",
                principalTable: "PlanDays",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Activities_PlanDays_PlanDayId",
                table: "Activities");

            migrationBuilder.DropIndex(
                name: "IX_Activities_PlanDayId",
                table: "Activities");

            migrationBuilder.DropColumn(
                name: "PlanDayId",
                table: "Activities");
        }
    }
}
