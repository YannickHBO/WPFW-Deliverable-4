using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class SyncProjectTextsAndTags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 5,
                column: "Description",
                value: "Setting up my own Kubernetes cluster: learning how to deploy containerised applications, scale them, and keep them running reliably and securely.\n\nThe project is on hold for now: running a cluster costs more than my budget allows at the moment.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 6,
                column: "Tags",
                value: "[\"React\",\"ASP.NET Core\",\"Azure\"]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 5,
                column: "Description",
                value: "Currently working on setting up my own Kubernetes cluster: learning how to deploy containerised applications, scale them, and keep them running reliably and securely.\n\nThe project is on hold for now: running a cluster costs more than my budget allows at the moment.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 6,
                column: "Tags",
                value: "[\"React\",\"ASP.NET Core\",\"SQL Server\"]");
        }
    }
}
