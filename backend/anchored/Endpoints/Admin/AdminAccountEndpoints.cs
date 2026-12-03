using System.ComponentModel.DataAnnotations;
using anchored.Data;
using anchored.DTOs;
using anchored.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace anchored.Endpoints.Admin;

/// <summary>
/// Account creation and profile editing. The existing AdminEndpoints keeps ownership
/// of GET /users and PUT /patients/{patientId}/therapist to avoid duplicate routes.
/// </summary>
public static class AdminAccountEndpoints
{
    public static RouteGroupBuilder MapAdminAccountEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/admins")
            .WithTags("Admins")
            .RequireAuthorization(policy => policy.RequireRole(Roles.Admin));

        group.MapPost("/users", CreateUser);
        group.MapPut("/users/{userId}", UpdateUser);
        return api;
    }

    private static async Task<IResult> CreateUser(
        CreateManagedUserRequest request,
        AppDbContext db,
        UserManager<AppUser> userManager)
    {
        var errors = ValidateDetails(request.FirstName, request.LastName, request.Email);

        if (!Enum.TryParse<Role>(request.Role, ignoreCase: false, out var role) ||
            !Enum.IsDefined(role))
        {
            errors["role"] = ["Choose Patient, Therapist, or Admin."];
        }

        if (string.IsNullOrWhiteSpace(request.Password))
            errors["password"] = ["A temporary password is required."];

        if (errors.Count != 0)
            return TypedResults.ValidationProblem(errors);

        var email = request.Email.Trim();
        if (await userManager.FindByEmailAsync(email) is not null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["email"] = ["An account with this email already exists."]
            });
        }

        var user = new AppUser
        {
            UserName = email,
            Email = email,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim()
        };

        await using var transaction = await db.Database.BeginTransactionAsync();

        var created = await userManager.CreateAsync(user, request.Password);
        if (!created.Succeeded)
            return IdentityErrors(created);

        var roleName = role.ToString();
        var assignedRole = await userManager.AddToRoleAsync(user, roleName);
        if (!assignedRole.Succeeded)
            return IdentityErrors(assignedRole);

        switch (role)
        {
            case Role.Patient:
                db.PatientProfiles.Add(new PatientProfile { UserId = user.Id });
                break;
            case Role.Therapist:
                db.TherapistProfiles.Add(new TherapistProfile { UserId = user.Id });
                break;
            case Role.Admin:
                db.AdminProfiles.Add(new AdminProfile { UserId = user.Id });
                break;
        }

        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        var response = new ManagedUserResponse(
            user.Id,
            $"{user.FirstName} {user.LastName}",
            role,
            null,
            role == Role.Patient ? "Pending" : "Not Required",
            AccountStatus.Active);

        return TypedResults.Created($"/api/admins/users/{user.Id}", response);
    }

    private static async Task<IResult> UpdateUser(
        string userId,
        UpdateManagedUserRequest request,
        UserManager<AppUser> userManager,
        AppDbContext db)
    {
        var errors = ValidateDetails(request.FirstName, request.LastName, request.Email);
        if (errors.Count != 0)
            return TypedResults.ValidationProblem(errors);

        var user = await userManager.FindByIdAsync(userId);
        if (user is null)
            return TypedResults.NotFound();

        var email = request.Email.Trim();
        var existing = await userManager.FindByEmailAsync(email);
        if (existing is not null && existing.Id != user.Id)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["email"] = ["An account with this email already exists."]
            });
        }

        user.FirstName = request.FirstName.Trim();
        user.LastName = request.LastName.Trim();
        user.Email = email;
        user.UserName = email;

        var updated = await userManager.UpdateAsync(user);
        if (!updated.Succeeded)
            return IdentityErrors(updated);

        var roles = await userManager.GetRolesAsync(user);
        var roleName = roles.FirstOrDefault(r => Enum.TryParse<Role>(r, out _));
        var role = roleName is not null && Enum.TryParse<Role>(roleName, out var parsed)
            ? parsed
            : (Role?)null;

        var patient = await db.PatientProfiles
            .AsNoTracking()
            .Include(p => p.FirstUseDisclosureAck)
            .Include(p => p.FirstChatDisclosureAck)
            .SingleOrDefaultAsync(p => p.UserId == user.Id);

        var disclosure = role != Role.Patient
            ? "Not Required"
            : patient?.FirstUseDisclosureAck is not null && patient.FirstChatDisclosureAck is not null
                ? "Acknowledged"
                : "Pending";

        var response = new ManagedUserResponse(
            user.Id,
            $"{user.FirstName} {user.LastName}",
            role ?? Role.Patient,
            patient?.AssignedTherapistId,
            disclosure,
            AccountStatus.Active);

        return TypedResults.Ok(response);
    }

    private static Dictionary<string, string[]> ValidateDetails(
        string? firstName, string? lastName, string? email)
    {
        var errors = new Dictionary<string, string[]>();

        if (string.IsNullOrWhiteSpace(firstName) || firstName.Trim().Length > 50)
            errors["firstName"] = ["First name is required (maximum 50 characters)."];

        if (string.IsNullOrWhiteSpace(lastName) || lastName.Trim().Length > 50)
            errors["lastName"] = ["Last name is required (maximum 50 characters)."];

        if (string.IsNullOrWhiteSpace(email) || !new EmailAddressAttribute().IsValid(email.Trim()))
            errors["email"] = ["Enter a valid email address."];

        return errors;
    }

    private static IResult IdentityErrors(IdentityResult result) =>
        TypedResults.ValidationProblem(result.Errors
            .GroupBy(e => e.Code)
            .ToDictionary(group => group.Key, group => group.Select(e => e.Description).ToArray()));
}
