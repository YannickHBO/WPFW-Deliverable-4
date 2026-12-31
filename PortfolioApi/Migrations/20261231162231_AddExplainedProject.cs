using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AddExplainedProject : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "Projects",
                columns: new[] { "Id", "Category", "Date", "Description", "DescriptionNl", "GitHubUrl", "InProgress", "Tags", "Title", "TitleNl", "TryItUrl" },
                values: new object[] { 11, "Web development", new DateOnly(2026, 12, 31), "An interactive look inside a language model, to go with my blog post on mechanistic interpretability.\n\nOne sentence goes through a small transformer step by step: tokens, embeddings, layers with attention, and the probabilities for the next token. In the last step you swap a feature, as Anthropic did in its research, and watch the answer change.\n\nThe model is drawn, not trained: its numbers are made up, but the experiments it repeats are real.", "Een interactieve blik in een taalmodel, bij mijn blogpost over mechanistic interpretability.\n\nEén zin gaat stap voor stap door een kleine transformer: tokens, embeddings, lagen met attention en de kansen voor het volgende token. In de laatste stap wissel je een feature, zoals Anthropic deed in zijn onderzoek, en zie je het antwoord veranderen.\n\nHet model is getekend, niet getraind: de getallen zijn verzonnen, maar de experimenten die het herhaalt zijn echt.", "https://github.com/YannickHBO/WPFW-Deliverable-4", false, "[\"React\",\"SVG\",\"Interpretability\"]", "Inside a Language Model", "In een taalmodel", "/explained" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 11);
        }
    }
}
