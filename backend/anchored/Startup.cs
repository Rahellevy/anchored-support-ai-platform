using anchored.Data;
using anchored.SeedScripts;
using Microsoft.EntityFrameworkCore;

namespace anchored;

public static class Startup
{
    /// <summary>
    /// Applies pending EF migrations (every environment), then seeds:
    /// Development = demo + test accounts, anything else = roles and one admin only.
    /// Fine for a single server; with several instances, run migrations as a separate deploy step instead.
    /// </summary>
    public static async Task MigrateAndSeedAsync(this WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;

        await services.GetRequiredService<AppDbContext>().Database.MigrateAsync();

        if (app.Environment.IsDevelopment())
            await UserSeeder.SeedAsync(services);
        else
            await UserSeeder.SeedProductionAsync(services);
    }
}
