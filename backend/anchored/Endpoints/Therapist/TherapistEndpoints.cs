using System.Security.Claims;
using anchored.Data;
using anchored.DTOs;
using anchored.Models;
using anchored.Setup;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using OpenAI.Chat;
using MatchType = anchored.Models.MatchType;

namespace anchored.Endpoints.Therapist;

public static class TherapistEndpoints
{
    public static RouteGroupBuilder MapTherapistEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/therapists")
            .WithTags("Therapists")
            .RequireAuthorization(policy => policy.RequireRole(Roles.Therapist));

        group.MapGet("/me/patients", GetMyPatients);
        group.MapGet("/patients/{patientId}/conversations", GetPatientConversations);
        group.MapGet("/alerts", GetAlerts);
        // Route parameter names must match the handler parameter names, or minimal APIs try to bind
        // them from the query string instead and every request fails with 400.
        group.MapPost("/alerts/{alertId:guid}/acknowledge", AcknowledgeAlert);
        group.MapGet("/conversations/{conversationId:guid}", GetConversation);
        group.MapPost("/conversations/{conversationId:guid}/review", MarkConversationReviewed);
        group.MapPost("/conversations/{conversationId:guid}/summary", GenerateConversationSummary);

        return api;
    }

    public static async Task<Results<Ok<List<PatientSummaryDto>>, NotFound, BadRequest>> GetMyPatients(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct
    )
    {
        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        var weekAgo = DateTimeOffset.UtcNow.AddDays(-7);

        var patients = await db
            .PatientProfiles.Where(p => p.AssignedTherapistId == therapistId)
            .Select(p => new
            {
                p.UserId,
                Name = p.User.FirstName + " " + p.User.LastName,
                // Across all of the patient's conversations
                LastMessageAt = db
                    .Messages.Where(m => m.Conversation.PatientId == p.UserId)
                    .Max(m => (DateTimeOffset?)m.SentAt),
                LastReviewedAt = db.Conversations.Where(c => c.PatientId == p.UserId).Max(c => c.LastReviewedAt),
                // Any patient message newer than its conversation's last review
                NeedsReview = db.Messages.Any(m =>
                    m.Conversation.PatientId == p.UserId
                    && m.Sender == MessageSender.Patient
                    && (m.Conversation.LastReviewedAt == null || m.SentAt > m.Conversation.LastReviewedAt)
                ),
                Messages = db.Messages.Count(m =>
                    m.Conversation.PatientId == p.UserId && m.Sender == MessageSender.Patient && m.SentAt >= weekAgo
                ),
                // Open alerts only, so a patient's flag badges clear once the therapist acknowledges them
                High = db.Alerts.Count(a =>
                    a.PatientId == p.UserId && a.Status == AlertStatus.Open && a.Severity == Severity.High
                ),
                Medium = db.Alerts.Count(a =>
                    a.PatientId == p.UserId && a.Status == AlertStatus.Open && a.Severity == Severity.Medium
                ),
            })
            .Select(p => new PatientSummaryDto(
                p.UserId,
                p.Name,
                p.LastMessageAt,
                p.Messages,
                p.High,
                p.Medium,
                p.NeedsReview,
                p.LastReviewedAt
            ))
            .ToListAsync(ct);

        return TypedResults.Ok(patients);
    }

    /// <summary>One assigned patient's conversations, most recent first.</summary>
    public static async Task<Results<Ok<PatientConversationsResponse>, NotFound>> GetPatientConversations(
        string patientId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct
    )
    {
        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        // Only the therapist's own patients
        var patient = await db
            .PatientProfiles.Where(p => p.UserId == patientId && p.AssignedTherapistId == therapistId)
            .Select(p => new { p.UserId, Name = p.User.FirstName + " " + p.User.LastName })
            .SingleOrDefaultAsync(ct);
        if (patient is null)
            return TypedResults.NotFound();

        var conversations = await db
            .Conversations.Where(c => c.PatientId == patientId && c.Messages.Any()) // skip ones opened but never used
            .OrderByDescending(c => c.LastMessageAt)
            .Select(c => new PatientConversationDto(
                c.Id,
                c.StartedAt,
                c.LastMessageAt,
                c.Messages.Count,
                db.Alerts.Count(a => a.ConversationId == c.Id && a.Status == AlertStatus.Open),
                c.Messages.Any(m =>
                    m.Sender == MessageSender.Patient && (c.LastReviewedAt == null || m.SentAt > c.LastReviewedAt)
                )
            ))
            .ToListAsync(ct);

        return TypedResults.Ok(new PatientConversationsResponse(patient.UserId, patient.Name, conversations));
    }

    public static async Task<Results<Ok<List<AlertDto>>, NoContent, NotFound>> GetAlerts(
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct
    )
    {
        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        var alerts = await db
            .Alerts.Where(a => a.Patient.AssignedTherapistId == therapistId)
            .OrderByDescending(a => a.RaisedAt)
            .Select(a => new AlertDto(
                a.Id,
                a.PatientId,
                a.Patient.User.FirstName + " " + a.Patient.User.LastName,
                a.ConversationId,
                a.MessageId,
                a.RuleId,
                a.RuleName,
                a.MatchType,
                a.Severity,
                a.Reason,
                a.Message.Content,
                a.RelatedMessages,
                a.Status,
                a.RaisedAt,
                a.AcknowledgedAt
            ))
            .ToListAsync(ct);

        return TypedResults.Ok(alerts);
    }

    public static async Task<Results<Ok, NotFound>> AcknowledgeAlert(
        Guid alertId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct
    )
    {
        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        var alert = await db.Alerts.SingleOrDefaultAsync(
            a => a.Id == alertId && a.Patient.AssignedTherapistId == therapistId,
            ct
        );
        if (alert is null)
            return TypedResults.NotFound();

        alert.Status = AlertStatus.Acknowledged;
        alert.AcknowledgedAt ??= DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok();
    }

    public static async Task<Results<Ok<ConversationDetailDto>, NotFound>> GetConversation(
        Guid conversationId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct,
        [FromQuery(Name = "startDate")] DateTimeOffset? startDate,
        [FromQuery(Name = "endDate")] DateTimeOffset? endDate
    )
    {
        var now = DateTimeOffset.UtcNow;
        endDate ??= now;
        startDate ??= now.AddDays(-7);

        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        var conversation = await db
            .Conversations.Where(c =>
                c.Id == conversationId
                && db.PatientProfiles.Any(p => p.UserId == c.PatientId && p.AssignedTherapistId == therapistId)
            )
            .Select(c => new ConversationDetailDto(
                c.Id,
                c.PatientId,
                c.Patient.FirstName + " " + c.Patient.LastName,
                c.Messages.OrderBy(m => m.SentAt)
                    .Where(m => m.SentAt >= startDate && m.SentAt <= endDate)
                    .Select(m => new MessageDto(m.Id, m.ConversationId, m.Sender, m.Content, m.SentAt))
                    .ToList(),
                c.LastReviewedAt != null && c.LastReviewedAt >= c.LastMessageAt,
                ""
            ))
            .SingleOrDefaultAsync(ct);

        return conversation is null ? TypedResults.NotFound() : TypedResults.Ok(conversation);
    }

    public static async Task<Results<Ok<ConversationSummaryDto>, NotFound, BadRequest>> GenerateConversationSummary(
        Guid conversationId,
        ClaimsPrincipal user,
        AppDbContext db,
        ChatClient client,
        IOptions<OpenAiOptions> options,
        CancellationToken ct
    )
    {
        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        var conversation = await db
            .Conversations.Where(c =>
                c.Id == conversationId
                && db.PatientProfiles.Any(p => p.UserId == c.PatientId && p.AssignedTherapistId == therapistId)
            )
            .Select(c => new
            {
                c.Id,
                c.PatientId,
                Messages = c
                    .Messages.OrderBy(m => m.SentAt)
                    .Select(m => new
                    {
                        m.Sender,
                        m.Content,
                        m.SentAt,
                    })
                    .ToList(),
            })
            .SingleOrDefaultAsync(ct);
        if (conversation is null)
            return TypedResults.NotFound();
        if (conversation.Messages.Count == 0)
            return TypedResults.BadRequest();

        // Keep the request bounded while prioritizing the most recent clinically relevant context.
        var transcript = string.Join(
            "\n",
            conversation
                .Messages.TakeLast(100)
                .Select(m =>
                    $"[{m.SentAt:yyyy-MM-dd HH:mm} UTC] {(m.Sender == MessageSender.Patient ? "Patient" : "AI assistant")}: {m.Content}"
                )
        );
        if (transcript.Length > 60000)
            transcript = transcript[^60000..];

        var prompt =
            "Summarize this patient-support AI conversation for the patient's assigned therapist. "
            + "Use concise headings: Main topics, Patient-reported concerns and emotions, Important statements, "
            + "Safety/red-flag concerns (only explicitly evidenced; say none evident if none), and Brief overall summary. "
            + "Do not diagnose, infer unsupported facts, or treat AI statements as patient disclosures. Distinguish patient statements from assistant suggestions. "
            + "If a risk concern appears, quote/paraphrase its evidence and indicate that human clinical review is needed; do not claim a risk assessment is definitive.\n\nTRANSCRIPT:\n"
            + transcript;
        var completion = await client.CompleteChatAsync(
            [
                new SystemChatMessage(
                    "You are a careful clinical conversation summarizer. Be factual, neutral, concise, and source-grounded."
                ),
                new UserChatMessage(prompt),
            ],
            new ChatCompletionOptions { MaxOutputTokenCount = Math.Min(options.Value.MaxOutputTokens, 1200) },
            ct
        );
        var summary = completion.Value.Content.FirstOrDefault()?.Text?.Trim();
        if (string.IsNullOrWhiteSpace(summary))
            return TypedResults.BadRequest();
        return TypedResults.Ok(new ConversationSummaryDto(summary));
    }

    public static async Task<Results<Ok, NotFound>> MarkConversationReviewed(
        Guid conversationId,
        ClaimsPrincipal user,
        AppDbContext db,
        CancellationToken ct
    )
    {
        var therapistId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (therapistId is null)
            return TypedResults.NotFound();

        var conversation = await db.Conversations.SingleOrDefaultAsync(
            c =>
                c.Id == conversationId
                && db.PatientProfiles.Any(p => p.UserId == c.PatientId && p.AssignedTherapistId == therapistId),
            ct
        );
        if (conversation is null)
            return TypedResults.NotFound();

        conversation.LastReviewedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok();
    }
}
