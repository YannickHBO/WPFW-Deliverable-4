namespace PortfolioApi.Dtos;

/// <summary>The CSRF token that React sends back in a header with every write.</summary>
public record CsrfTokenDto(string Token);
