using PortfolioApi.Dtos;

namespace PortfolioApi.Services;

public enum ContactResult
{
    Sent,
    TooManyMessages,
    Failed
}

public interface IContactService
{
    Task<ContactResult> SendAsync(ContactMessageDto message);
}
