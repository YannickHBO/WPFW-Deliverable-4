using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AddDutchTexts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DescriptionNl",
                table: "Projects",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TitleNl",
                table: "Projects",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ContentNl",
                table: "BlogPosts",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TitleNl",
                table: "BlogPosts",
                type: "nvarchar(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 1,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { "Mount Fuji beklommen via het Sengen-pad, voordat het officiële klimseizoen was begonnen. Het bovenste deel van de berg lag nog onder de sneeuw, waardoor het traag ging: de hele tocht duurde 15 uur, met 42 kilometer en zo'n 3.000 meter stijgen en dalen.", "Mount Fuji beklommen" });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 2,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 3,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 4,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 5,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 6,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 7,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 8,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 9,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 10,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 11,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 12,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { "Deze keer geen commit, maar zeker een mijlpaal om vast te leggen: vandaag liep ik de allereerste editie van The Hague Marathon. 42,195 kilometer, binnen in 3:35:59.", "The Hague Marathon" });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 13,
                columns: new[] { "ContentNl", "TitleNl" },
                values: new object[] { "Tot nu toe werd elke commit op deze site vanzelf een blogpost. Dat was leuk voor de eerste tien, maar na een paar weken raakten de echte updates ondergesneeuwd door commitberichten. Dus heb ik ze verplaatst: de homepage toont nu mijn GitHub-activiteit van de afgelopen vier weken, geteld per dag en inclusief het werk in privérepository's. De eerste commits, tot aan de marathon, blijven hier staan als herinnering aan hoe deze site begon. Vanaf nu is deze blog voor updates uit mijn leven.", "Waarom mijn commits van de blog zijn verdwenen" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 1,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een filmdatabase die ik voor een familielid heb gebouwd, zodat de hele filmcollectie op één plek staat: films bekijken, zoeken en toevoegen, in plaats van losse lijstjes.", "Filmdatabase" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 2,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een website voor Stichting Accessibility, ontworpen en getest volgens WCAG, zodat hij werkt voor mensen die een schermlezer gebruiken, geen muis kunnen gebruiken of slecht zien.", "Website Stichting Accessibility" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 3,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een onderzoek naar package poisoning en de Shai-Hulud-wormen die de ontwikkelaarswereld sinds eind 2025 teisteren.\n\nShai-Hulud verspreidt zich via npm: een besmet pakket voert bij de installatie code uit, steelt inloggegevens van ontwikkelaars zoals npm- en GitHub-tokens, en publiceert daarmee vergiftigde versies van andere pakketten die het slachtoffer beheert. Ik heb onderzocht hoe deze aanvallen zich verspreiden, hoe je ze ontdekt en hoe je je ertegen verdedigt: lockfiles en vastgezette versies, installatiescripts uitzetten, wachten voordat je gloednieuwe releases gebruikt, en publicatietokens met beperkte rechten die snel verlopen.", "Deepdive in package poisoning" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 4,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een groot taalmodel dat volledig op mijn eigen hardware draait in plaats van in de cloud.\n\nPrompts en documenten verlaten de computer nooit. Er is dus geen derde partij die ze kan opslaan, lezen of er een model mee kan trainen, er zijn geen API-sleutels die kunnen uitlekken en er gaan geen gegevens over het internet. Het werkt ook offline en ik bepaal zelf welk model draait en wanneer het wordt bijgewerkt. Daardoor is het geschikt voor gevoelige of vertrouwelijke gegevens.", "Lokale AI-assistent" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 5,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Mijn eigen Kubernetes-cluster opzetten: leren hoe je applicaties in containers uitrolt, opschaalt en betrouwbaar en veilig laat draaien.\n\nHet project ligt voorlopig stil: een cluster laten draaien kost op dit moment meer dan mijn budget toelaat.", "Kubernetes-cluster" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 6,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Je kijkt ernaar: een portfolio en blog die ik vanaf de database zelf heb gebouwd, zonder template.\n\nDe frontend is gemaakt met React en heeft een typemachinelook, fotogalerijen en een toegankelijkheidsbalk die pagina's kan voorlezen. Daarachter zit mijn eigen ASP.NET Core Web API, die de projecten en blogposts via EF Core in SQL Server opslaat. Accounts hebben rollen, dus alleen een editor of admin kan de inhoud wijzigen.\n\nAlles draait in Docker-containers op Azure. Elke wijziging wordt eerst getest en gaat automatisch online als de tests slagen.", "Deze website" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 7,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een addon voor Guild Wars 2 waarmee spelers de drukke interface van de game kunnen herindelen: onderdelen verplaatsen, vergroten of verbergen, en in een gevecht in één oogopslag zien wat ertoe doet.\n\nGuild Wars 2 is een oudere game en heeft, anders dan zijn concurrenten, weinig opties om de interface aan te passen. Sommige PvE-addons lossen dat op door het geheugen van de game te bewerken. De mijne is gemaakt voor competitieve modi en laat het geheugen daarom met rust: hij gebruikt alleen wat de game al op het scherm van de speler tekent, en verandert hoe dat getekend wordt. De enige uitzondering is het gevechtsoverzicht, dat zijn cijfers uit de addon ArcDPS haalt.\n\nWat hij doet:\n- Skill bar: elk onderdeel apart verplaatsen en vergroten, met een indeling per profession.\n- Boons en conditions: je eigen iconen, waar je ze maar wilt, met een waarschuwing als er in een gevecht een ontbreekt die je nodig hebt.\n- Squadpaneel: een compact overzicht van de health, boons en conditions van je party.\n- Gevechtsoverzicht: de kills, deaths en downs van je squad per gevecht.\n- Markers: de iconen boven spelers, commanders en targets vergroten en een andere kleur geven.\n- Indelingen: wissel ertussen met een sneltoets, of deel er een met een code.\n\nHoe het werkt: de addon haakt in op de DirectX 11-draw-calls van de game. Hij herkent iconen aan hun pixels en leest tekst met Windows OCR, en verplaatst, verbergt of vervangt daarna wat de game tekent.\n\nHet moeilijkste is solide logica vinden voor onderdelen die van een voorwaarde afhangen. Een waarde uit het geheugen lezen en vervangen zou veel makkelijker zijn. Om de tag van één commander een eigen afbeelding te geven, moet de addon bijvoorbeeld uitzoeken van wie die tag is. Hij leest de namen op het scherm en kiest de naam die een kwart seconde recht onder de tag blijft staan, terwijl de namen van andere spelers voorbijschuiven.", null });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een simpele topografiequiz met drie kaarten: de Amerikaanse staten, Europa en Afrika, elk met een eigen top 10.\n\nIk vind aardrijkskunde erg leuk, maar de meeste sites met dit soort quizzen hangen vol advertenties of zijn gewoon niet erg gebruiksvriendelijk. Dus heb ik er zelf een gemaakt: met toegankelijkheidsfuncties en zonder advertenties.", "Topografiequiz" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 9,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Een lettertype gemaakt van mijn eigen handschrift. De naam komt van hanenpoten: een slordig, kriebelig handschrift.\n\nIk heb elk teken op een geprint sjabloon geschreven en er een foto van gemaakt. Een Python-programma dat ik heb geschreven doet de rest: het trekt de foto recht, vindt de inkt in elk vakje en zet die om in de contouren van een lettertype.\n\nIn een echt handschrift zijn geen twee letters precies hetzelfde. Daarom heb ik elke kleine letter drie keer geschreven, en wisselt het lettertype tijdens het typen tussen die versies. Druk op \"probeer het\" om deze hele site in mijn handschrift te lezen.", null });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 10,
                columns: new[] { "DescriptionNl", "TitleNl" },
                values: new object[] { "Mijn eigen analyse van de loopjes van mijn Garmin-horloge, ingebouwd in deze site.\n\nIk upload de bestanden van het horloge, en de site tekent de route, het tempo en de hartslag, de splits en persoonlijke records. Een privacyzone rond mijn huis knipt het begin en het eind van elke route af voordat er iets wordt opgeslagen.\n\nOp een trainingskalender sleep ik elk loopje naar een dag van mijn marathonschema. De site beoordeelt elke training op hartslag (op schema, deels of niet op schema) en legt uit waarom. Een afgerond schema krijgt een score op basis van de afstand die ik heb gelopen en hoe goed de trainingen gingen.\n\nDruk op \"probeer het\" voor een demo met een verzonnen schema en verzonnen loopjes: sleep loopjes naar dagen, open een dag en upload voorbeeldbestanden. Er wordt niets opgeslagen.", "Hardloopanalyse" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DescriptionNl",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "TitleNl",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "ContentNl",
                table: "BlogPosts");

            migrationBuilder.DropColumn(
                name: "TitleNl",
                table: "BlogPosts");
        }
    }
}
