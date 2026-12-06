using Microsoft.AspNetCore.HttpOverrides;
using System.Text.Json.Serialization;
using anchored;
using anchored.Data;
using anchored.Endpoints.Admin;
using anchored.Endpoints.Auth;
using anchored.Endpoints.Patient;
using anchored.Endpoints.Therapist;
using anchored.Hubs;
using anchored.Models;
using anchored.Setup;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Serilog;


var builder = WebApplication.CreateBuilder(args);

// Setup Logger
Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information()
    .WriteTo.Console()
    .WriteTo.File("logs/anchored-log-.txt", rollingInterval: RollingInterval.Day)
    .Enrich.FromLogContext()
    .CreateLogger();

try
{
    Log.Information("Starting Anchored Clinician AI app...");

    // Redirect standard .NET internal logs through Serilog
    builder.Host.UseSerilog();

    // Shared infrastructure
    builder.Services.AddDbContext<AppDbContext>(options =>
    {
        options.UseNpgsql(
            builder.Configuration.GetConnectionString("Default"),
            npsql => npsql.UseVector()
        );
    });

    builder.Services.AddDataProtection()
        .SetApplicationName("Anchored Support Services - Clinician AI");


    builder.Services.AddSignalR()
        .AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));;
    // Caddy (HTTPS) → nginx → this app over plain HTTP. Trust their X-Forwarded-* headers so the app knows the
    // browser used HTTPS (the auth cookie then gets the Secure flag). Safe because only the Docker network
    // can reach this container; its port isn't published.
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.KnownIPNetworks.Clear();
        o.KnownProxies.Clear();
    });
    builder.Services.AddHealthChecks();
    builder.Services.AddProblemDetails();
    builder.Services.ConfigureHttpJsonOptions(o =>
    {
        o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

    builder.Services.AddOptions<OpenAiOptions>()
        .BindConfiguration(OpenAiOptions.Section)
        .ValidateDataAnnotations()
        .ValidateOnStart();

    builder.Services.AddOptions<AiPricingOptions>()
        .BindConfiguration(AiPricingOptions.Section);

    builder.Services.AddScoped<AiUsageRecorder>();

    //Features:
    builder.Services.AddAuthFeature();
    builder.Services.AddChatFeature();
    builder.Services.AddRedFlagsFeature();
    builder.Services.AddKnowledgeBaseFeature();

    var app = builder.Build();

    app.UseForwardedHeaders(); // first, so everything after sees the real scheme and client IP
    app.UseSerilogRequestLogging();

    app.UseExceptionHandler(); // unhandled exceptions -> 500 ProblemDetails
    app.UseAuthentication();
    app.UseAuthorization();

    await app.MigrateAndSeedAsync();

    // Endpoints:
    var api = app.MapGroup("/api");
    api.MapAuthEndpoints();
    api.MapPatientEndpoints();
    api.MapTherapistEndpoints();
    api.MapAdminEndpoints();
    api.MapAdminAccountEndpoints();

    app.MapHub<ChatHub>("/hubs/chat");
    app.MapHealthChecks("/health").ShortCircuit();

    app.Run();

}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Error(ex, "Host terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}
