namespace PortfolioApi.Dtos;

/// <summary>A stored photo: the address to put in a blog post, and its size in pixels.</summary>
public record PhotoDto(string Url, int Width, int Height);
