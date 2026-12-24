import { eventName } from './EventIcon.jsx';

const ofTotal = (part, whole) => `${part} of ${whole}`;

/**
 * A finished plan's score: the share of the distance I ran times how well the sessions went, and the score to beat
 * from my other finished plans. An injury or holiday during the plan is a tag next to it. Public with a published plan.
 */
export default function PlanScore({ summary, plans }) {
  const score = summary.score;
  const best = plans
    .filter((other) => other.id !== summary.id && other.score?.score != null)
    .sort((a, b) => b.score.score - a.score.score)[0];
  const compared = best && score.score != null
    ? (best.score.score > score.score ? `To beat: ${best.name} · ${best.score.score}` : 'Best so far')
    : null;

  return (
    <section className="plan-score" aria-label="Score">
      <p className="plan-score__value">
        <span className="plan-score__number">{score.score ?? '–'}</span>
        <span className="plan-score__label">Score</span>
      </p>
      <dl className="plan-score__parts">
        <div>
          <dt>Distance</dt>
          <dd>{score.distancePercent}% <span>({ofTotal(Math.round(score.doneKm), `${Math.round(score.plannedKm)} km`)})</span></dd>
        </div>
        <div>
          <dt>On target</dt>
          <dd>
            {score.graded > 0 ? `${score.onTargetPercent}%` : '–'}{' '}
            <span>({ofTotal(score.onTarget, score.graded)}{score.partly > 0 ? `, ${score.partly} partly` : ''})</span>
          </dd>
        </div>
      </dl>
      {(score.tags.length > 0 || compared) && (
        <p className="plan-score__notes">
          {score.tags.map((tag) => <span key={tag} className="activity-flag">{eventName(tag)}</span>)}
          {compared && <span className="plan-score__compared">{compared}</span>}
        </p>
      )}
    </section>
  );
}
