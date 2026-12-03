using System.Text.Json.Serialization;

namespace anchored.DTOs;

/// <summary>Request body for creating an administrator-managed account.</summary>
public sealed record CreateManagedUserRequest(
    string FirstName,
    string LastName,
    string Email,
    string Password,
    string Role);

/// <summary>Request body for updating an account's name and email.</summary>
public sealed record UpdateManagedUserRequest(
    string FirstName,
    string LastName,
    string Email);
