using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AddHanepotenProject : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "Projects",
                columns: new[] { "Id", "Category", "Date", "Description", "GitHubUrl", "InProgress", "Tags", "Title", "TryItUrl" },
                values: new object[] { 9, "Typography", new DateOnly(2026, 12, 24), "A font made from my own handwriting. Hanepoten is Dutch for scrawly handwriting.\n\nI wrote every character on a printed template and took a photo of it. A Python program I wrote does the rest: it straightens the photo, finds the ink in every box and traces it into the outlines of a font.\n\nIn real handwriting no two letters are exactly the same, so I wrote every lowercase letter three times and the font switches between those versions as you type. Press \"try it\" to read this whole site in my handwriting.", null, false, "[\"Python\",\"Image processing\",\"OpenType\"]", "Hanepoten", "/try/hanepoten" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 9);
        }
    }
}
