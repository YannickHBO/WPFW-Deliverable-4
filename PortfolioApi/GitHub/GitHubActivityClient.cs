using System.Net.Http.Headers;
using Microsoft.Extensions.Options;
using PortfolioApi.Dtos;

namespace PortfolioApi.GitHub;

/// <summary>
/// Asks GitHub for my contributions (commits, pull requests, reviews) per day. These are the numbers of the
/// graph on my public GitHub profile: private work is counted, but GitHub gives no repository names.
/// The HttpClient (base address, User-Agent, timeout) is configured in Program.cs.
/// </summary>
public class GitHubActivityClient(HttpClient http, IOptions<GitHubOptions> options)
{
    private const string Login = "YannickHBO";

    /// <summary>Four weeks of seven days, including today.</summary>
    private const int Days = 28;

    private const string Query = """
        query($login: String!, $from: DateTime!, $to: DateTime!) {
          user(login: $login) {
            contributionsCollection(from: $from, to: $to) {
              contributionCalendar {
                totalContributions
                weeks { contributionDays { date contributionCount } }
              }
            }
          }
        }
        """;

    /// <exception cref="HttpRequestException">GitHub is unreachable, refuses the token or gives no data.</exception>
    public async Task<GitHubActivityDto> GetAsync(CancellationToken cancellationToken)
    {
        var to = DateTime.UtcNow;
        var from = to.Date.AddDays(1 - Days);

        using var request = new HttpRequestMessage(HttpMethod.Post, "graphql")
        {
            Content = JsonContent.Create(new { query = Query, variables = new { login = Login, from, to } })
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.Value.Token);

        using var response = await http.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();

        // GraphQL reports errors with status 200 and empty data, so check for the data itself.
        var answer = await response.Content.ReadFromJsonAsync<Answer>(cancellationToken);
        var calendar = answer?.Data?.User?.ContributionsCollection.ContributionCalendar
            ?? throw new HttpRequestException("GitHub answered without contribution data.");

        return new GitHubActivityDto(
            calendar.TotalContributions,
            calendar.Weeks
                .SelectMany(week => week.ContributionDays)
                .Select(day => new GitHubDayDto(day.Date, day.ContributionCount))
                .ToList());
    }

    // Only the parts of GitHub's JSON that are used here.
    private record Answer(AnswerData? Data);
    private record AnswerData(AnswerUser? User);
    private record AnswerUser(Collection ContributionsCollection);
    private record Collection(Calendar ContributionCalendar);
    private record Calendar(int TotalContributions, List<Week> Weeks);
    private record Week(List<Day> ContributionDays);
    private record Day(DateOnly Date, int ContributionCount);
}
