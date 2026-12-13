using System.Threading.RateLimiting;
using PortfolioApi.Contact;
using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

/// <summary>
/// Decides whether a message from the contact form is sent. The message itself is not stored and not logged.
/// </summary>
/// <param name="limiter">One limit for all visitors together (see Program.cs). It protects my mailbox and the
/// daily number of mails at Resend, and can't be avoided by using another IP address.</param>
public class ContactService(ResendClient resend, RateLimiter limiter, ILogger<ContactService> logger) : IContactService
{
    public async Task<ContactResult> SendAsync(ContactMessageDto message)
    {
        // A bot filled in the invisible field. It gets the normal answer, so it doesn't learn what gave it away.
        if (!string.IsNullOrEmpty(message.LeaveEmpty))
        {
            logger.LogInformation("Contact form: message from a bot ignored.");
            return ContactResult.Sent;
        }

        using var permit = limiter.AttemptAcquire();
        if (!permit.IsAcquired) return ContactResult.TooManyMessages;

        try
        {
            await resend.SendAsync(message);
            return ContactResult.Sent;
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException) // or a timeout
        {
            logger.LogError("Contact form: message not sent. {Reason}", exception.Message);
            return ContactResult.Failed;
        }
    }
}
