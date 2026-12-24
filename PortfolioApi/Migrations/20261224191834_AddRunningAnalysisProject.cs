using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AddRunningAnalysisProject : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "Projects",
                columns: new[] { "Id", "Category", "Date", "Description", "GitHubUrl", "InProgress", "Tags", "Title", "TryItUrl" },
                values: new object[] { 10, "Web development", new DateOnly(2026, 12, 1), "My own analysis of the runs from my Garmin watch, built into this site.\n\nI upload the files from the watch, and the site draws the route, pace and heart rate, splits and personal records. A privacy zone around my home cuts the start and end off every route before anything is stored.\n\nOn a training calendar I drag every run onto a day of my marathon plan. The site grades each session on heart rate (on target, partly or off target) and says why. A finished plan gets a score from the distance I ran and how well the sessions went.\n\nPress \"try it\" for a demo with a made-up plan and made-up runs: drag runs onto days, open a day and upload sample files. Nothing is saved.", "https://github.com/YannickHBO/WPFW-Deliverable-4", true, "[\"React\",\"ASP.NET Core\",\"SVG\"]", "Running Analysis", "/try/training" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 10);
        }
    }
}
