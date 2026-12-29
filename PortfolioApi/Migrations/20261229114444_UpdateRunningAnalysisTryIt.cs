using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class UpdateRunningAnalysisTryIt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 10,
                columns: new[] { "Description", "DescriptionNl" },
                values: new object[] { "My own analysis of the runs from my Garmin watch, built into this site.\n\nI upload the files from the watch, and the site draws the route, pace and heart rate, splits and personal records. A privacy zone around my home cuts the start and end off every route before anything is stored.\n\nOn a training calendar I drag every run onto a day of my marathon plan. The site grades each session on heart rate (on target, partly or off target) and says why. A finished plan gets a score from the distance I ran and how well the sessions went.\n\nPress \"try it\" to see how my running developed: my fitness and my pace at the same heart rate, worked out from all my runs. From there, a demo with a made-up plan and made-up runs lets you drag runs onto days, open a day and upload sample files. Nothing is saved.", "Mijn eigen analyse van de loopjes van mijn Garmin-horloge, ingebouwd in deze site.\n\nIk upload de bestanden van het horloge, en de site tekent de route, het tempo en de hartslag, de splits en persoonlijke records. Een privacyzone rond mijn huis knipt het begin en het eind van elke route af voordat er iets wordt opgeslagen.\n\nOp een trainingskalender sleep ik elk loopje naar een dag van mijn marathonschema. De site beoordeelt elke training op hartslag (op schema, deels of niet op schema) en legt uit waarom. Een afgerond schema krijgt een score op basis van de afstand die ik heb gelopen en hoe goed de trainingen gingen.\n\nDruk op \"probeer het\" om te zien hoe mijn hardlopen zich ontwikkelde: mijn fitheid en mijn tempo bij dezelfde hartslag, berekend uit al mijn loopjes. Van daaruit kun je in een demo met een verzonnen schema en verzonnen loopjes loopjes naar dagen slepen, een dag openen en voorbeeldbestanden uploaden. Er wordt niets opgeslagen." });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 10,
                columns: new[] { "Description", "DescriptionNl" },
                values: new object[] { "My own analysis of the runs from my Garmin watch, built into this site.\n\nI upload the files from the watch, and the site draws the route, pace and heart rate, splits and personal records. A privacy zone around my home cuts the start and end off every route before anything is stored.\n\nOn a training calendar I drag every run onto a day of my marathon plan. The site grades each session on heart rate (on target, partly or off target) and says why. A finished plan gets a score from the distance I ran and how well the sessions went.\n\nPress \"try it\" for a demo with a made-up plan and made-up runs: drag runs onto days, open a day and upload sample files. Nothing is saved.", "Mijn eigen analyse van de loopjes van mijn Garmin-horloge, ingebouwd in deze site.\n\nIk upload de bestanden van het horloge, en de site tekent de route, het tempo en de hartslag, de splits en persoonlijke records. Een privacyzone rond mijn huis knipt het begin en het eind van elke route af voordat er iets wordt opgeslagen.\n\nOp een trainingskalender sleep ik elk loopje naar een dag van mijn marathonschema. De site beoordeelt elke training op hartslag (op schema, deels of niet op schema) en legt uit waarom. Een afgerond schema krijgt een score op basis van de afstand die ik heb gelopen en hoe goed de trainingen gingen.\n\nDruk op \"probeer het\" voor een demo met een verzonnen schema en verzonnen loopjes: sleep loopjes naar dagen, open een dag en upload voorbeeldbestanden. Er wordt niets opgeslagen." });
        }
    }
}
