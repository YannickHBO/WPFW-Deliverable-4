using PortfolioApi.Models;

namespace PortfolioApi.Activities;

/// <summary>
/// The score of a finished plan: the distance I ran of what it asked, times how well the sessions went. A plan I gave
/// up halfway can't score well on the few sessions I did run. Missed days count as missed; an injury or holiday during
/// the plan shows as a tag, so the reason is next to the score.
/// </summary>
/// <param name="PlannedKm">The middle of each run day's range, added up.</param>
/// <param name="DoneKm">Per run day what I ran, at most what it asked; runs on rest days and extra runs don't count.</param>
/// <param name="Graded">Run days with runs and a grade (on target, partly, off target); VO2max days and races have none.</param>
/// <param name="Score">0-100: distance share × adherence, where on target counts 1 and partly ½. Null without grades.</param>
/// <param name="Tags">The kinds of events during the plan that explain missed training (TrainingEventRules.TagKinds).</param>
public sealed record PlanScore(
    double PlannedKm,
    double DoneKm,
    int DistancePercent,
    int Graded,
    int OnTarget,
    int Partly,
    int OffTarget,
    int OnTargetPercent,
    int? Score,
    IReadOnlyList<string> Tags);

public static class PlanScoring
{
    /// <param name="days">The plan's days.</param>
    /// <param name="sessions">Per plan day id with runs: their distance together (km) and their grade.</param>
    /// <param name="eventKinds">The kinds of the events that overlap the plan's dates.</param>
    public static PlanScore Score(IEnumerable<PlanDay> days, IReadOnlyDictionary<int, (double Km, RunGrade? Grade)> sessions,
        IEnumerable<string> eventKinds)
    {
        double planned = 0, done = 0;
        int onTarget = 0, partly = 0, offTarget = 0;
        foreach (var day in days.Where(PlanMatching.IsRunDay))
        {
            var asked = Middle(day.KmMin, day.KmMax);
            planned += asked;
            if (!sessions.TryGetValue(day.Id, out var session)) continue;
            done += Math.Min(session.Km, asked);
            switch (session.Grade?.Verdict)
            {
                case "on_target": onTarget++; break;
                case "partly": partly++; break;
                case "off_target": offTarget++; break;
            }
        }

        var graded = onTarget + partly + offTarget;
        var distanceShare = planned > 0 ? done / planned : 0;
        int? score = graded > 0 ? (int)Math.Round(100 * distanceShare * (onTarget + 0.5 * partly) / graded) : null;
        var kinds = eventKinds.ToHashSet();
        return new PlanScore(
            Math.Round(planned, 1),
            Math.Round(done, 1),
            (int)Math.Round(100 * distanceShare),
            graded,
            onTarget,
            partly,
            offTarget,
            graded > 0 ? (int)Math.Round(100.0 * onTarget / graded) : 0,
            score,
            TrainingEventRules.TagKinds.Where(kinds.Contains).ToList());
    }

    /// <summary>"8-10 km" asks 9; one end alone counts as it is.</summary>
    private static double Middle(double? min, double? max) => (min, max) switch
    {
        ({ } a, { } b) => (a + b) / 2,
        ({ } a, null) => a,
        (null, { } b) => b,
        _ => 0
    };
}
