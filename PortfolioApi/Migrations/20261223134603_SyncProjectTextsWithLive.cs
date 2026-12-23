using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class SyncProjectTextsWithLive : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 2,
                column: "Description",
                value: "A website for Stichting Accessibility, designed and tested against WCAG so it works for people who use a screen reader, can't use a mouse or have low vision.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 3,
                column: "Description",
                value: "An investigation into package poisoning and the Shai-Hulud worms that have been hitting the developer community since late 2025. \n\nShai-Hulud spreads through npm: an infected package runs code on install, steals developer credentials such as npm and GitHub tokens, and uses them to publish poisoned versions of other packages its victim maintains. I looked at how these attacks spread, how to detect them, and how to defend against them: lockfiles and pinned versions, disabling install scripts, waiting before adopting brand-new releases, and scoped, short-lived publishing tokens.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 4,
                column: "Description",
                value: "A large language model running entirely on my own hardware instead of in the cloud. \n\nPrompts and documents never leave the machine, so there is no third party that can store, read or train on them, no API keys that can leak, and no data crossing the internet. It also works offline and keeps me in control of which model runs and when it gets updated, which makes it suitable for sensitive or confidential data.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 6,
                columns: new[] { "Description", "Title" },
                values: new object[] { "You're looking at it: a portfolio and blog that I built from the database up, without a template.\n\nThe frontend is made with React and has a typewriter look, photo galleries and an accessibility bar that can read pages aloud. Behind it is my own ASP.NET Core Web API, which stores the projects and blog posts in SQL Server via EF Core. Accounts have roles, so only an editor or admin can change the content.\n\nEverything runs in Docker containers on Azure. Every change is tested first, and goes online automatically when the tests pass.", "This Website" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 7,
                columns: new[] { "Description", "Title" },
                values: new object[] { "An addon for Guild Wars 2 that lets players rearrange the game's busy interface: move, resize or hide parts of it, and see what matters in a fight at a glance.\n\nGuild Wars 2 is an older game and, unlike its competitors, has very few options to customize its interface. Some PvE addons solve this by editing the game's memory. Mine is made for competitive modes, so it leaves the memory alone: it only uses what the game already draws on the player's own screen, and changes how it is drawn. The one exception is the fight overview, which gets its numbers from the addon ArcDPS.\n\nWhat it does:\n- Skill bar: move and resize each part on its own, with a layout per profession.\n- Boons and conditions: your own icons, wherever you want them, with a warning when one you need is missing in combat.\n- Squad panel: a compact view of your party's health, boons and conditions.\n- Fight overview: your squad's kills, deaths and downs per fight.\n- Markers: resize and recolour the icons above players, commanders and targets.\n- Layouts: switch between them with a keybind, or share one with a code.\n\nHow it works: the addon hooks into the game's DirectX 11 draw calls. It recognizes icons by their pixels and reads text with Windows OCR, and then moves, hides or replaces what the game draws.\n\nThe hardest part is finding solid logic for elements that depend on a condition. Reading a value from memory and replacing it would be much easier. To give one commander's tag its own picture, for example, the addon has to work out whose tag it is. It reads the names on screen and picks the one that stays right under the tag for a quarter of a second, while other players' names drift past.", "UI Overhaul (GW2 addon)" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                column: "Description",
                value: "A simple geography quiz with three maps: the US states, Europe and Africa, each with its own top 10.\n\nI enjoy geography a lot, but most sites with these quizzes are plastered with ads or just not very user-friendly, so I made my own: with accessibility features and without ads.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 2,
                column: "Description",
                value: "A website built for Stichting Accessibility, with accessibility as the starting point: designed and tested against WCAG so it works for screen reader users, keyboard users and people with low vision.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 3,
                column: "Description",
                value: "An investigation into package poisoning and the Shai-Hulud worms that have been hitting the developer community since late 2025. Shai-Hulud spreads through npm: an infected package runs code on install, steals developer credentials such as npm and GitHub tokens, and uses them to publish poisoned versions of other packages its victim maintains. I looked at how these attacks spread, how to detect them, and how to defend against them: lockfiles and pinned versions, disabling install scripts, waiting before adopting brand-new releases, and scoped, short-lived publishing tokens.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 4,
                column: "Description",
                value: "A large language model running entirely on my own hardware instead of in the cloud. Prompts and documents never leave the machine, so there is no third party that can store, read or train on them, no API keys that can leak, and no data crossing the internet. It also works offline and keeps me in control of which model runs and when it gets updated, which makes it suitable for sensitive or confidential data.");

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 6,
                columns: new[] { "Description", "Title" },
                values: new object[] { "This website: a React frontend with a typewriter look, an accessibility bar and photo galleries, backed by my own ASP.NET Core Web API that stores projects and blog posts in SQL Server via EF Core.", "WPFWDesigns Portfolio" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 7,
                columns: new[] { "Description", "Title" },
                values: new object[] { "A Guild Wars 2 addon (Nexus) that lets players move, scale and hide parts of the game's HUD, adds a compact squad panel, custom boon icons and warnings. It works purely on the rendered picture via DirectX 11 draw-call hooks and Windows OCR, and never reads or writes game memory, so it stays within ArenaNet's rules.", "UI Rearrange (GW2 addon)" });

            migrationBuilder.UpdateData(
                table: "Projects",
                keyColumn: "Id",
                keyValue: 8,
                column: "Description",
                value: "A simple geography quiz with three maps: the US states, Europe and Africa, each with its own top 10. I enjoy geography a lot, but most sites with these quizzes are plastered with ads or just not very user-friendly, so I made my own: with accessibility features and without ads.");
        }
    }
}
