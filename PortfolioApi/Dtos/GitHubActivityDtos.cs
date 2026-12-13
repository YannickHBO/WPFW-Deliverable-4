namespace PortfolioApi.Dtos;

/// <summary>My GitHub contributions of the last four weeks, oldest day first. Counts only, no repository names.</summary>
public record GitHubActivityDto(int Total, IReadOnlyList<GitHubDayDto> Days);

public record GitHubDayDto(DateOnly Date, int Count);
