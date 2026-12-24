using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PortfolioApi.Migrations
{
    /// <inheritdoc />
    public partial class AddActivities : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Activities",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    StartTime = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UtcOffsetMinutes = table.Column<int>(type: "int", nullable: false),
                    Sport = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    SubSport = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    IsIndoor = table.Column<bool>(type: "bit", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    TimerSeconds = table.Column<double>(type: "float", nullable: false),
                    ElapsedSeconds = table.Column<double>(type: "float", nullable: false),
                    DistanceM = table.Column<double>(type: "float", nullable: false),
                    CorrectedDistanceM = table.Column<double>(type: "float", nullable: true),
                    AvgHr = table.Column<int>(type: "int", nullable: true),
                    MaxHr = table.Column<int>(type: "int", nullable: true),
                    AscentM = table.Column<int>(type: "int", nullable: true),
                    HasRoute = table.Column<bool>(type: "bit", nullable: false),
                    IsHidden = table.Column<bool>(type: "bit", nullable: false),
                    FileHash = table.Column<string>(type: "char(64)", unicode: false, fixedLength: true, maxLength: 64, nullable: false),
                    ImportedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Activities", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ActivityLaps",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ActivityId = table.Column<int>(type: "int", nullable: false),
                    Index = table.Column<int>(type: "int", nullable: false),
                    StartSeconds = table.Column<double>(type: "float", nullable: false),
                    TimerSeconds = table.Column<double>(type: "float", nullable: false),
                    DistanceM = table.Column<double>(type: "float", nullable: false),
                    AvgHr = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActivityLaps", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ActivityLaps_Activities_ActivityId",
                        column: x => x.ActivityId,
                        principalTable: "Activities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ActivityStreams",
                columns: table => new
                {
                    ActivityId = table.Column<int>(type: "int", nullable: false),
                    FormatVersion = table.Column<int>(type: "int", nullable: false),
                    PointCount = table.Column<int>(type: "int", nullable: false),
                    Data = table.Column<byte[]>(type: "varbinary(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActivityStreams", x => x.ActivityId);
                    table.ForeignKey(
                        name: "FK_ActivityStreams_Activities_ActivityId",
                        column: x => x.ActivityId,
                        principalTable: "Activities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "BestEfforts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ActivityId = table.Column<int>(type: "int", nullable: false),
                    DistanceM = table.Column<int>(type: "int", nullable: false),
                    Seconds = table.Column<double>(type: "float", nullable: false),
                    StartSeconds = table.Column<double>(type: "float", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BestEfforts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BestEfforts_Activities_ActivityId",
                        column: x => x.ActivityId,
                        principalTable: "Activities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Activities_FileHash",
                table: "Activities",
                column: "FileHash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Activities_StartTime",
                table: "Activities",
                column: "StartTime");

            migrationBuilder.CreateIndex(
                name: "IX_ActivityLaps_ActivityId_Index",
                table: "ActivityLaps",
                columns: new[] { "ActivityId", "Index" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BestEfforts_ActivityId",
                table: "BestEfforts",
                column: "ActivityId");

            migrationBuilder.CreateIndex(
                name: "IX_BestEfforts_DistanceM_Seconds",
                table: "BestEfforts",
                columns: new[] { "DistanceM", "Seconds" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ActivityLaps");

            migrationBuilder.DropTable(
                name: "ActivityStreams");

            migrationBuilder.DropTable(
                name: "BestEfforts");

            migrationBuilder.DropTable(
                name: "Activities");
        }
    }
}
