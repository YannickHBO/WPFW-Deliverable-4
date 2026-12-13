namespace PortfolioApi.Contact;

/// <summary>Settings for the contact form. Never in appsettings.json: only in user-secrets or the host's settings.</summary>
public class ContactOptions
{
    /// <summary>Setting Resend:ApiKey, a key that may only send mail.</summary>
    public string? ApiKey { get; set; }

    /// <summary>
    /// Setting Contact:ToEmail, the address that receives the messages. Without a domain of my own, Resend only
    /// sends to the address of the Resend account.
    /// </summary>
    public string? ToEmail { get; set; }
}
