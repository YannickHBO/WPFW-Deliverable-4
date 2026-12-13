namespace PortfolioApi.Auth;

/// <summary>Names used by the CSRF check: the API expects the token in this header on every write.</summary>
public static class Csrf
{
    public const string HeaderName = "X-CSRF-TOKEN";
    public const string CookieName = "PortfolioCsrf";
}
