using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class CorrectProjectDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 5,
                columns: new[] { "Date", "Description" },
                values: new object[] { new DateOnly(2026, 10, 1), "Currently working on setting up my own Kubernetes cluster: learning how to deploy containerised applications, scale them, and keep them running reliably and securely.\n\nThe project is on hold for now: running a cluster costs more than my budget allows at the moment." });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                column: "Date",
                value: new DateOnly(2026, 7, 1));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 5,
                columns: new[] { "Date", "Description" },
                values: new object[] { new DateOnly(2026, 11, 1), "Currently working on setting up my own Kubernetes cluster: learning how to deploy containerised applications, scale them, and keep them running reliably and securely." });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                column: "Date",
                value: new DateOnly(2026, 12, 23));
        }
    }
}
