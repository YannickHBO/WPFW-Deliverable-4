import { runTypeBookName, runTypeName } from './activityFormat.js';

// The verdict as a word with an icon in a status colour: the word carries the meaning, the colour only helps.
const verdicts = {
  on_target: { label: 'On target', glyph: 'M5 10.5l3 3 7-7' },
  partly: { label: 'Partly', glyph: 'M5 10h10' },
  off_target: { label: 'Off target', glyph: 'M6 6l8 8M14 6l-8 8' },
  not_judged: { label: 'Not graded', glyph: 'M7 10h6' }
};

/** The book's term when the plain name says something else ("Tempo run" is "Lactate threshold"). */
function bookTerm(purpose) {
  const term = runTypeBookName(purpose);
  return term && !runTypeName(purpose).toLowerCase().startsWith(term.toLowerCase()) ? term : null;
}

const share = (part, whole) => `${Math.round((part / whole) * 100)}%`;
const minutes = (seconds) => Math.round(seconds / 60);
const km = (metres) => (metres / 1000).toFixed(1);

export const verdictLabel = (verdict) => verdicts[verdict].label;

/**
 * The grade as a mark in the text colour, without the status colour: for places that have their own colours, like the
 * training calendar. Not graded is an empty ring.
 */
export function VerdictMark({ verdict, size = 14 }) {
  return (
    <svg className="verdict-mark" width={size} height={size} viewBox="4 4 12 12" aria-hidden="true" focusable="false">
      {verdict === 'not_judged'
        ? <circle cx="10" cy="10" r="4.5" />
        : <path d={verdicts[verdict].glyph} />}
    </svg>
  );
}

/** "133–149 bpm", or "138 bpm or lower" for recovery runs, which have no bottom. */
function band(grade) {
  return grade.bandMinBpm === null
    ? `${grade.bandMaxBpm} bpm or lower`
    : `${grade.bandMinBpm}–${grade.bandMaxBpm} bpm`;
}

/** Why a run has no grade. */
const notGraded = {
  no_heart_rate: 'No heart rate to grade it by.',
  intervals: 'Intervals are too short to grade by heart rate.',
  race: 'Races aren\'t graded.'
};

const percent = (fraction) => `${Math.round(fraction * 100)}%`;

const kmRange = (min, max) => (min === max || max === null ? `${min}` : `${min}–${max}`);

/**
 * What was graded, one line each: what the day asked, what the run did, and what that needed. The distance counts on
 * a plan day; the heart rate is a share of the time for an easy run, and a stretch in the band for a workout.
 */
function gradeChecks(grade) {
  const { rules } = grade; // What each verdict needs, from the server that graded it (RunGrading.cs).
  const checks = [];
  const judged = grade.verdict !== 'not_judged';
  if (grade.plannedKmMin !== null && grade.distanceM !== null) {
    const isShort = grade.distanceM < rules.shortRunShare * grade.plannedKmMin * 1000;
    checks.push({
      label: 'Distance',
      goal: `${kmRange(grade.plannedKmMin, grade.plannedKmMax)} km`,
      done: `${km(grade.distanceM)} km`,
      status: judged ? (isShort ? 'partly' : 'on_target') : null,
      note: judged ? `${(rules.shortRunShare * grade.plannedKmMin).toFixed(1)} km needed` : null
    });
  }
  if (!judged) return checks;

  // A run that was only too short was fine on heart rate.
  const status = grade.reason === 'short_run' ? 'on_target' : grade.verdict;
  if (grade.segmentSeconds !== null) {
    const inKm = grade.targetMetres !== null;
    const notes = [inKm
      ? `${km(rules.workoutOnTargetShare * grade.targetMetres)} km needed`
      : `${minutes(rules.workoutOnTargetShare * grade.targetSeconds)} min needed`];
    if (grade.marginBpm > 0 && grade.bandMinBpm !== null) notes.push(`up to ${grade.marginBpm} bpm under counts`);
    if (grade.reason === 'harder') notes.push('mostly above the band');
    if (grade.reason === 'easier') notes.push('mostly below the band');
    checks.push({
      label: 'Heart rate',
      goal: inKm ? `${km(grade.targetMetres)} km at ${band(grade)}` : `${minutes(grade.targetSeconds)} min at ${band(grade)}`,
      done: inKm ? `${km(grade.segmentMetres)} km in one stretch` : `${minutes(grade.segmentSeconds)} min in one stretch`,
      status,
      note: notes.join(' · ')
    });
  } else {
    const notes = [`${percent(rules.easyInBandShare)} needed, at most ${percent(rules.easyTooHardShare)} above`];
    if (grade.reason === 'harder') notes.push(`${share(grade.aboveSeconds, grade.countedSeconds)} was above`);
    if (grade.reason === 'easier') notes.push(`${share(grade.belowSeconds, grade.countedSeconds)} was below`);
    if (grade.skippedSeconds > 0) notes.push(`first ${minutes(grade.skippedSeconds)} min not counted`);
    checks.push({
      label: 'Heart rate',
      goal: band(grade),
      done: `${share(grade.inBandSeconds, grade.countedSeconds)} of the time`,
      status,
      note: notes.join(' · ')
    });
  }
  return checks;
}

/**
 * The verdict first, then why: per graded thing the goal, what was done and what that needed, each with its own mark.
 * "as" names the run type a run on its own was graded as.
 */
export function GradeChecks({ grade, as }) {
  if (!grade) return <p className="grade-checks__reason">No heart rate to grade it by.</p>;
  const checks = gradeChecks(grade);
  return (
    <div className="grade-checks">
      <p className="grade-checks__verdict">
        <Verdict verdict={grade.verdict} />
        {as && <span className="grade-checks__as">as {as}</span>}
      </p>
      {grade.verdict === 'not_judged' && <p className="grade-checks__reason">{notGraded[grade.reason]}</p>}
      {checks.length > 0 && (
        <dl className="grade-checks__list">
          {checks.map((check) => (
            <div key={check.label} className="grade-checks__row">
              <dt>
                {check.status ? <VerdictDisc verdict={check.status} size={16} /> : <span className="grade-checks__blank" />}
                {check.label}
                {check.status && <span className="is-visually-hidden">: {verdictLabel(check.status)}</span>}
              </dt>
              <dd>
                <span className="grade-checks__values">
                  <span className="is-visually-hidden">Goal: </span>{check.goal}
                  {' '}<span aria-hidden="true">→</span><span className="is-visually-hidden">, done: </span>{' '}
                  {check.done}
                </span>
                {check.note && <span className="grade-checks__note">{check.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {grade.runCount > 1 && <p className="grade-checks__reason">{grade.runCount} runs together.</p>}
    </div>
  );
}

/** The icon alone, in the status colour; the label goes next to it or in hidden text. */
export function VerdictDisc({ verdict, size = 18 }) {
  return (
    <svg className={`run-verdict-disc run-verdict--${verdict}`} width={size} height={size} viewBox="0 0 20 20"
      aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="9" className="run-verdict__disc" />
      <path d={verdicts[verdict].glyph} className="run-verdict__glyph" />
    </svg>
  );
}

export function Verdict({ verdict }) {
  return (
    <span className={`run-verdict run-verdict--${verdict}`}>
      <VerdictDisc verdict={verdict} />
      {verdicts[verdict].label}
    </span>
  );
}

/**
 * What the run was for, then how well it did that: the verdict first and why, as on a plan day (GradeChecks).
 * @param control for an editor: a select in place of the run type's name
 * @param plan a link to the plan day the run was for
 */
export default function RunGrade({ purpose, isEstimated, grade, control, plan }) {
  return (
    <section className="activity-section run-grade">
      <h2>Purpose</h2>
      <p className="run-grade__line">
        {control || (
          <>
            <strong>{runTypeName(purpose)}</strong>
            {isEstimated && <span className="activity-flag">Estimated</span>}
          </>
        )}
        {plan}
      </p>
      <GradeChecks grade={grade} />
      <p className="activity-page__note">
        {bookTerm(purpose)
          ? `In Pete Pfitzinger's Advanced Marathoning: ${bookTerm(purpose)}.`
          : "Run types from Pete Pfitzinger's Advanced Marathoning."}
      </p>
    </section>
  );
}
