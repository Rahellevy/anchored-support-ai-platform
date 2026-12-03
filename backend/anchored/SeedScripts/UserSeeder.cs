using anchored.Data;
using anchored.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Serilog;
using ILogger = Serilog.ILogger;

namespace anchored.SeedScripts;

/// <summary>
/// Seeds only the three fictional local demo accounts configured under Seed.
/// No additional synthetic users are created.
/// </summary>
public static class UserSeeder
{
    private static readonly ILogger s_log = Log.ForContext(typeof(UserSeeder));

    public static async Task SeedAsync(IServiceProvider services)
    {
        s_log.Information("Seeding the three fictional demo accounts");

        var roles = services.GetRequiredService<RoleManager<IdentityRole>>();
        var config = services.GetRequiredService<IConfiguration>();
        var users = services.GetRequiredService<UserManager<AppUser>>();
        var db = services.GetRequiredService<AppDbContext>();

        foreach (var role in Roles.All)
        {
            if (!await roles.RoleExistsAsync(role))
            {
                var result = await roles.CreateAsync(new IdentityRole(role));
                if (!result.Succeeded)
                    throw new InvalidOperationException("Could not create role " + role + ": " +
                        string.Join("; ", result.Errors.Select(e => e.Description)));
            }
        }

        var admin = await AddDemoUserAsync(Roles.Admin, config, users);
        var therapist = await AddDemoUserAsync(Roles.Therapist, config, users);
        var patient = await AddDemoUserAsync(Roles.Patient, config, users);

        await EnsureProfileAsync(db, admin.Id, Roles.Admin, null);
        await EnsureProfileAsync(db, therapist.Id, Roles.Therapist, null);
        await EnsureProfileAsync(db, patient.Id, Roles.Patient, therapist.Id);
        await db.SaveChangesAsync();

        s_log.Information("Fictional admin, therapist, and patient demo accounts are ready");
    }

    private static async Task<AppUser> AddDemoUserAsync(
        string role,
        IConfiguration config,
        UserManager<AppUser> users)
    {
        var email = config[$"Seed:{role}:Email"];
        var password = config[$"Seed:{role}:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException($"Seed:{role}:Email and Seed:{role}:Password must be configured.");

        var names = role switch
        {
            Roles.Admin => (First: "Riley", Last: "Chen"),
            Roles.Therapist => (First: "Morgan", Last: "Hale"),
            Roles.Patient => (First: "Jordan", Last: "Avery"),
            _ => throw new InvalidOperationException($"Unknown demo role: {role}")
        };

        var user = await users.FindByEmailAsync(email);
        if (user is null)
        {
            user = new AppUser
            {
                UserName = email,
                Email = email,
                FirstName = names.First,
                LastName = names.Last
            };

            var created = await users.CreateAsync(user, password);
            if (!created.Succeeded)
                throw new InvalidOperationException($"Seeding demo account {email} failed: " +
                    string.Join("; ", created.Errors.Select(e => e.Description)));
        }

        if (!await users.IsInRoleAsync(user, role))
        {
            var added = await users.AddToRoleAsync(user, role);
            if (!added.Succeeded)
                throw new InvalidOperationException($"Could not assign role {role} to {email}: " +
                    string.Join("; ", added.Errors.Select(e => e.Description)));
        }

        return user;
    }

    private static async Task EnsureProfileAsync(AppDbContext db, string userId, string role, string? therapistId)
    {
        if (role == Roles.Admin && !await db.AdminProfiles.AnyAsync(a => a.UserId == userId))
            db.AdminProfiles.Add(new AdminProfile { UserId = userId });
        else if (role == Roles.Therapist && !await db.TherapistProfiles.AnyAsync(t => t.UserId == userId))
            db.TherapistProfiles.Add(new TherapistProfile { UserId = userId });
        else if (role == Roles.Patient && !await db.PatientProfiles.AnyAsync(p => p.UserId == userId))
            db.PatientProfiles.Add(new PatientProfile { UserId = userId, AssignedTherapistId = therapistId });
    }
}
