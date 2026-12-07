using anchored.Data;
using anchored.DTOs.RedFlags;
using anchored.Models;
using anchored.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Serilog;
using ILogger = Serilog.ILogger;

namespace anchored.Hubs;

[Authorize(Roles = Roles.Patient)]
public class ChatHub(AppDbContext db, IChatResponder responder, RedFlagMatcher redFlagMatcher) : Hub
{
    private static readonly ILogger s_log = Log.ForContext<ChatHub>();

    public async Task JoinConversation(Guid conversationId)
    {
        await GetOwnedConversationAsync(conversationId);
        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(conversationId));
    }

    public async Task SendMessage(Guid conversationId, string content)
    {
        content = content.Trim();
        if (content.Length is 0 or > 4000)
            throw new HubException("Message must be 1-4000 characters.");

        var conversation = await GetOwnedConversationAsync(conversationId);

        // Save the patient's message, then broadcast it
        var message = new Message
        {
            ConversationId = conversationId,
            Sender = MessageSender.Patient,
            Content = content,
        };
        db.Messages.Add(message);
        conversation.LastMessageAt = message.SentAt;
        await db.SaveChangesAsync();
        await Clients.Group(GroupName(conversationId)).SendAsync("ReceiveMessage", MessageDto.From(message));

        // Red flags: store hits as alerts for the assigned therapist
        IReadOnlyList<RedFlagMatch> matches = [];
        try
        {
            matches = await redFlagMatcher.FindMatchesAsync(message.Content, Context.ConnectionAborted);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Preserve the patient's message and allow the actual chat response to proceed,
            // but log the detection failure rather than pretending an AI check succeeded.
            s_log.Error(ex, "Red-flag analysis failed for conversation {ConversationId}", conversationId);
        }

        foreach (var match in matches)
        {
            var open = await db.Alerts.FirstOrDefaultAsync(a =>
                a.ConversationId == conversationId && a.RuleId == match.RuleId && a.Status == AlertStatus.Open
            );
            if (open is not null)
                open.RelatedMessages++;
            else
            {
                db.Alerts.Add(
                    new Alert
                    {
                        PatientId = conversation.PatientId,
                        ConversationId = conversationId,
                        MessageId = message.Id,
                        RuleId = match.RuleId,
                        RuleName = match.Name,
                        MatchType = match.MatchType,
                        Severity = match.Severity,
                        Reason = match.Reason,
                    }
                );
            }
        }

        // Saved before the AI call, so alerts survive even if that call fails
        if (matches.Count > 0)
            await db.SaveChangesAsync();

        // Never write a fabricated assistant reply when the real provider fails. The patient's
        // message remains saved; the client receives an error and can retry after configuration
        // or provider availability is restored.
        AiReply response;
        try
        {
            response = await responder.ReplyAsync(conversationId, Context.ConnectionAborted);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            s_log.Error(ex, "AI reply failed for conversation {ConversationId}", conversationId);
            throw new HubException(
                "The AI service could not generate a response. Your message was saved; please try again."
            );
        }
        var reply = new Message
        {
            ConversationId = conversationId,
            Sender = MessageSender.Assistant,
            Content = response.Text,
        };
        db.Messages.Add(reply);
        conversation.LastMessageAt = reply.SentAt;
        await db.SaveChangesAsync();
        await Clients.Group(GroupName(conversationId)).SendAsync("ReceiveMessage", MessageDto.From(reply));
    }

    private async Task<Conversation> GetOwnedConversationAsync(Guid id) =>
        await db.Conversations.SingleOrDefaultAsync(c => c.Id == id && c.PatientId == Context.UserIdentifier)
        ?? throw new HubException("Conversation not found.");

    private static string GroupName(Guid id) => $"conversation:{id}";
}
