using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AddQuizRegions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Every result from before this migration is from the US states map, the only one there was.
            migrationBuilder.AddColumn<string>(
                name: "Region",
                table: "QuizScores",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "us-states");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                columns: new[] { "Description", "Title" },
                values: new object[] { "A simple geography quiz with three maps: the US states, Europe and Africa, each with its own top 10. I enjoy geography a lot, but most sites with these quizzes are plastered with ads or just not very user-friendly, so I made my own: with accessibility features and without ads.", "Geography Quiz" });

            migrationBuilder.CreateIndex(
                name: "IX_QuizScores_Region",
                table: "QuizScores",
                column: "Region");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_QuizScores_Region",
                table: "QuizScores");

            migrationBuilder.DropColumn(
                name: "Region",
                table: "QuizScores");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                columns: new[] { "Description", "Title" },
                values: new object[] { "A simple US states quiz. I enjoy geography a lot, but most sites with these quizzes are plastered with ads or just not very user-friendly, so I made my own: with accessibility features and without ads. For now it's only the US states; I'll slowly expand it to other regions.", "US States Quiz" });
        }
    }
}
