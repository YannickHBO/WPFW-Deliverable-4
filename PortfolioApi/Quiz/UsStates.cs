namespace PortfolioApi.Quiz;

/// <summary>
/// The 50 states of the US states quiz, by their postal code. The map in the frontend
/// (client/src/quiz/usStatesMap.js) uses the same codes. Washington D.C. is not a state, so it is not in the game.
/// </summary>
public static class UsStates
{
    public static readonly IReadOnlyList<string> Codes =
    [
        "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
        "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
        "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
        "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
        "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
    ];

    public static int Count => Codes.Count;

    private static readonly HashSet<string> Known = new(Codes, StringComparer.Ordinal);

    public static bool IsKnown(string? code) => code is not null && Known.Contains(code);
}
