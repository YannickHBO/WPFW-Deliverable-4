import { EventIcon, eventName } from './EventIcon.jsx';
import { useT } from '../language.js';

/** One part of the score as a bar: the percentage to read at a glance, the numbers behind it small. */
function Meter({ label, percent, detail }) {
  return (
    <div className="plan-meter">
      <dt>{label}</dt>
      <dd>
        <span className="plan-meter__bar" aria-hidden="true">
          <span style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
        </span>
        <strong>{percent === null ? '–' : `${percent}%`}</strong>
        <span className="plan-meter__detail">{detail}</span>
      </dd>
    </div>
  );
}

/**
 * A finished plan's score: the share of the distance I ran times how well the sessions went, and the score to beat
 * from my other finished plans. An injury or holiday during the plan is a tag next to it. Public with a published plan.
 */
export default function PlanScore({ summary, plans }) {
  const t = useT();
  const score = summary.score;
  const best = plans
    .filter((other) => other.id !== summary.id && other.score?.score != null)
    .sort((a, b) => b.score.score - a.score.score)[0];
  const compared = best && score.score != null
    ? (best.score.score > score.score
      ? t(`To beat: ${best.name} · ${best.score.score}`, `Te verslaan: ${best.name} · ${best.score.score}`)
      : t('Best so far', 'Beste tot nu toe'))
    : null;

  return (
    <section className="plan-score" aria-label="Score">
      <p className="plan-score__value">
        <span className="plan-score__number">{score.score ?? '–'}</span>
        <span className="plan-score__label">Score</span>
      </p>
      <dl className="plan-score__parts">
        <Meter
          label={t('Distance', 'Afstand')}
          percent={score.distancePercent}
          detail={`${Math.round(score.doneKm)} / ${Math.round(score.plannedKm)} km`}
        />
        <Meter
          label={t('On target', 'Op schema')}
          percent={score.graded > 0 ? score.onTargetPercent : null}
          detail={`${score.onTarget} / ${score.graded}${score.partly > 0 ? t(` · ${score.partly} partly`, ` · ${score.partly} deels`) : ''}`}
        />
      </dl>
      {(score.tags.length > 0 || compared) && (
        <p className="plan-score__notes">
          {score.tags.map((tag) => (
            <span key={tag} className="plan-score__tag"><EventIcon kind={tag} /> {eventName(tag)}</span>
          ))}
          {compared && <span className="plan-score__compared">{compared}</span>}
        </p>
      )}
    </section>
  );
}
