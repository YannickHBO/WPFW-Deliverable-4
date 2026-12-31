using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class UpdateExplainedProjectText : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 11,
                columns: new[] { "Description", "DescriptionNl" },
                values: new object[] { "An interactive look inside a language model, to go with my blog post on mechanistic interpretability.\n\nOne sentence goes through a small transformer step by step: tokens, embeddings, layers with attention, and the probabilities for the next token. In the last step you swap a feature, as researchers did with a real model, and watch the answer change.\n\nThe model is drawn, not trained: its numbers are made up, but the experiments it repeats are real.", "Een interactieve blik in een taalmodel, bij mijn blogpost over mechanistische interpreteerbaarheid.\n\nEén zin gaat stap voor stap door een kleine transformer: tokens, embeddings, lagen met attention en de kansen voor het volgende token. In de laatste stap wissel je een feature, zoals onderzoekers deden bij een echt model, en zie je het antwoord veranderen.\n\nHet model is getekend, niet getraind: de getallen zijn verzonnen, maar de experimenten die het herhaalt zijn echt." });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 11,
                columns: new[] { "Description", "DescriptionNl" },
                values: new object[] { "An interactive look inside a language model, to go with my blog post on mechanistic interpretability.\n\nOne sentence goes through a small transformer step by step: tokens, embeddings, layers with attention, and the probabilities for the next token. In the last step you swap a feature, as Anthropic did in its research, and watch the answer change.\n\nThe model is drawn, not trained: its numbers are made up, but the experiments it repeats are real.", "Een interactieve blik in een taalmodel, bij mijn blogpost over mechanistic interpretability.\n\nEén zin gaat stap voor stap door een kleine transformer: tokens, embeddings, lagen met attention en de kansen voor het volgende token. In de laatste stap wissel je een feature, zoals Anthropic deed in zijn onderzoek, en zie je het antwoord veranderen.\n\nHet model is getekend, niet getraind: de getallen zijn verzonnen, maar de experimenten die het herhaalt zijn echt." });
        }
    }
}
