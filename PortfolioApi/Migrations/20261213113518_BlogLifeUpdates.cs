using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class BlogLifeUpdates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SyncedCommits");

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 14);

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 15);

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 16);

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 17);

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 18);

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 19);

            migrationBuilder.DeleteData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 20);

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 1,
                column: "Title",
                value: "Climbing Mount Fuji");

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 12,
                column: "Title",
                value: "The Hague Marathon");

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 13,
                columns: new[] { "CommitSha", "Content", "PublishedDate", "Title" },
                values: new object[] { null, "Until now, every commit on this site became a blog post by itself. That was fun for the first ten, but after a few weeks the real updates were buried under commit messages. So I moved them: the home page now shows my GitHub activity of the last four weeks, counted per day and including the work in private repositories. The first commits, up to the marathon, stay here as a reminder of how this site started. From now on, this blog is for life updates.", new DateTime(2026, 12, 13, 12, 45, 0, 0, DateTimeKind.Unspecified), "Why my commits left the blog" });

            // The commit posts that the commit sync added (they are not in the seed data, so EF Core doesn't
            // know them). The first ten commits (Id 2-11) stay; posts without a CommitSha are never touched.
            migrationBuilder.Sql("DELETE FROM BlogPosts WHERE CommitSha IS NOT NULL AND Id > 11");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SyncedCommits",
                columns: table => new
                {
                    Sha = table.Column<string>(type: "nchar(40)", fixedLength: true, maxLength: 40, nullable: false),
                    SyncedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SyncedCommits", x => x.Sha);
                });

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 1,
                column: "Title",
                value: "Blog Post 1");

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 12,
                column: "Title",
                value: "Blog Post 12");

            migrationBuilder.UpdateData(
                table: "BlogPosts",
                keyColumn: "Id",
                keyValue: 13,
                columns: new[] { "CommitSha", "Content", "PublishedDate", "Title" },
                values: new object[] { "f7353fb131697e83aec75eb39167cd3490fb436d", "Portfolio API (.NET 10, EF Core, SQL Server) en React-frontend die projecten en blogposts uit de API laadt", new DateTime(2026, 11, 7, 14, 11, 50, 0, DateTimeKind.Unspecified), "Blog Post 13" });

            migrationBuilder.InsertData(
                table: "BlogPosts",
                columns: new[] { "Id", "CommitSha", "Content", "PublishedDate", "Title" },
                values: new object[,]
                {
                    { 14, "d0d06a2445390303822de4f8c36fdf836c056028", "Clean up README by removing outdated sections", new DateTime(2026, 11, 7, 14, 20, 19, 0, DateTimeKind.Unspecified), "Blog Post 14" },
                    { 15, "dec11af5460c3955d02e5a8d0e7a0bc6fb33f412", "Add blog galleries, project tags and site content", new DateTime(2026, 11, 7, 15, 53, 29, 0, DateTimeKind.Unspecified), "Blog Post 15" },
                    { 16, "865d8e8c1684256cd15c52df41b37479fd016bfe", "Revert \"Add blog galleries, project tags and site content\"", new DateTime(2026, 11, 7, 15, 55, 35, 0, DateTimeKind.Unspecified), "Blog Post 16" },
                    { 17, "b3531cc585024485bb365fe9d87e61737b2d5de0", "Add blog galleries, project tags and site content", new DateTime(2026, 11, 7, 16, 8, 50, 0, DateTimeKind.Unspecified), "Blog Post 17" },
                    { 18, "e38e03e115d7db9aec65219bae7e5a9bdf77efbc", "Enhance README with setup and architecture details", new DateTime(2026, 11, 7, 16, 27, 9, 0, DateTimeKind.Unspecified), "Blog Post 18" },
                    { 19, "b5dbd8c4f11bf31f86f4c82b25b86760c09713e2", "Updated readme to add frontend run commands", new DateTime(2026, 11, 8, 14, 21, 59, 0, DateTimeKind.Unspecified), "Blog Post 19" },
                    { 20, "8a4f4a0dfd4a736c73a126f10242f2f0fbbeb117", "Readme opgeschoond, technische documentatie naar architectuur document verplaatst.", new DateTime(2026, 11, 8, 19, 53, 43, 0, DateTimeKind.Unspecified), "Blog Post 20" }
                });
        }
    }
}
