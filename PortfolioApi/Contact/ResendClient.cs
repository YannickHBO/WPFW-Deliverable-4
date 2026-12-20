using System.Net.Http.Headers;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using PortfolioApi.Dtos;

namespace PortfolioApi.Contact;

/// <summary>
/// Sends a message from the contact form to me, through the mail service Resend. The mail is plain text, so
/// nothing a visitor types can become HTML or a script in my mailbox.
/// The HttpClient (base address, User-Agent, timeout) is configured in Program.cs.
/// </summary>
public class ResendClient(HttpClient http, IOptions<ContactOptions> options)
{
    /// <summary>Resend's own address, for accounts without a domain. Replying goes to the visitor (reply_to).</summary>
    private const string From = "Vulpen Design contact form <onboarding@resend.dev>";

    /// <exception cref="HttpRequestException">Resend is unreachable or doesn't accept the mail.</exception>
    public async Task SendAsync(ContactMessageDto message)
    {
        if (string.IsNullOrEmpty(options.Value.ApiKey) || string.IsNullOrEmpty(options.Value.ToEmail))
            throw new HttpRequestException("Resend:ApiKey or Contact:ToEmail is not set.");

        using var request = new HttpRequestMessage(HttpMethod.Post, "emails")
        {
            Content = JsonContent.Create(new
            {
                from = From,
                to = options.Value.ToEmail,
                reply_to = message.Email,
                subject = $"Message from {message.Name}",
                text = $"Name: {message.Name}\nE-mail: {message.Email}\n\n{message.Message}"
            })
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.Value.ApiKey);

        using var response = await http.SendAsync(request);
        if (response.IsSuccessStatusCode) return;

        // Only the name of the error, such as daily_quota_exceeded: Resend's full text can contain my address.
        ResendError? error = null;
        try { error = await response.Content.ReadFromJsonAsync<ResendError>(); }
        catch (System.Text.Json.JsonException) { } // Not JSON: the status code says enough.
        throw new HttpRequestException($"Resend answered {(int)response.StatusCode} ({error?.Name ?? "no name"}).");
    }

    private record ResendError([property: JsonPropertyName("name")] string? Name);
}
