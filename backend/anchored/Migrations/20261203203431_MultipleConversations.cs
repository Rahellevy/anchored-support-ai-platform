using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace anchored.Migrations
{
    /// <inheritdoc />
    public partial class MultipleConversations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_conversations_PatientId",
                table: "conversations");

            migrationBuilder.CreateIndex(
                name: "IX_conversations_PatientId_LastMessageAt",
                table: "conversations",
                columns: new[] { "PatientId", "LastMessageAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_conversations_PatientId_LastMessageAt",
                table: "conversations");

            migrationBuilder.CreateIndex(
                name: "IX_conversations_PatientId",
                table: "conversations",
                column: "PatientId",
                unique: true);
        }
    }
}
