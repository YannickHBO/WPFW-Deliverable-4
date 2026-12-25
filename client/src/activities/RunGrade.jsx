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

/** "12.1 of 16–19 km." for a run well under its plan day's distance. */
function planned(grade) {
  const range = grade.plannedKmMin === grade.plannedKmMax ? grade.plannedKmMin : `${grade.plannedKmMin}–${grade.plannedKmMax}`;
  return `${km(grade.distanceM)} of ${range} km.`;
}

/** "133–149 bpm", or "138 bpm or lower" for recovery runs, which have no bottom. */
function band(grade) {
  return grade.bandMinBpm === null
    ? `${grade.bandMaxBpm} bpm or lower`
    : `${grade.bandMinBpm}–${grade.bandMaxBpm} bpm`;
}

/** A workout's heart rate a little under its band still counts: ", or up to 3 bpm under". */
const margin = (grade) => (grade.marginBpm > 0 && grade.bandMinBpm !== null ? `, or up to ${grade.marginBpm} bpm under` : '');

/** The numbers behind the verdict, in one or two sentences. */
export function explainGrade(grade) {
  const main = explainHeartRate(grade);
  return grade.reason === 'short_run' ? `${main} ${planned(grade)}` : main;
}

function explainHeartRate(grade) {
  switch (grade.reason) {
    case 'no_heart_rate': return 'No heart rate to grade it by.';
    case 'intervals': return 'Intervals are too short to grade by heart rate.';
    case 'race': return 'Races aren\'t graded.';
    default: break;
  }

  if (grade.segmentSeconds !== null) {
    const stretch = grade.targetMetres !== null
      ? `${km(grade.segmentMetres)} of ${km(grade.targetMetres)} km in one stretch at ${band(grade)}${margin(grade)}.`
      : `${minutes(grade.segmentSeconds)} of ${minutes(grade.targetSeconds)} minutes in one stretch at ${band(grade)}${margin(grade)}.`;
    if (grade.reason === 'harder') return `${stretch} Mostly above the band.`;
    if (grade.reason === 'easier') return `${stretch} Mostly below the band.`;
    return stretch;
  }

  const after = grade.skippedSeconds > 0 ? `, after the first ${minutes(grade.skippedSeconds)} minutes` : '';
  const main = `${share(grade.inBandSeconds, grade.countedSeconds)} of the time at ${band(grade)}${after}.`;
  if (grade.verdict === 'on_target' || grade.reason === 'short_run') return main;
  if (grade.reason === 'harder') return `${main} ${share(grade.aboveSeconds, grade.countedSeconds)} above it.`;
  return `${main} ${share(grade.belowSeconds, grade.countedSeconds)} below it.`;
}

// What a verdict needs, as in RunGrading.cs (the server grades; these only say why): change both together.
const rules = { easyInBand: 0.7, easyTooHard: 0.3, workoutStretch: 0.9, shortRun: 0.8 };

const kmRange = (min, max) => (min === max || max === null ? `${min}` : `${min}–${max}`);

/**
 * What was graded, one line each: what the day asked, what the run did, and what that needed. The distance counts on
 * a plan day; the heart rate is a share of the time for an easy run, and a stretch in the band for a workout.
 */
function gradeChecks(grade) {
  const checks = [];
  const judged = grade.verdict !== 'not_judged';
  if (grade.plannedKmMin !== null && grade.distanceM !== null) {
    const isShort = grade.distanceM < rules.shortRun * grade.plannedKmMin * 1000;
    checks.push({
      label: 'Distance',
      goal: `${kmRange(grade.plannedKmMin, grade.plannedKmMax)} km`,
      done: `${km(grade.distanceM)} km`,
      status: judged ? (isShort ? 'partly' : 'on_target') : null,
      note: judged ? `${(rules.shortRun * grade.plannedKmMin).toFixed(1)} km needed` : null
    });
  }
  if (!judged) return checks;

  // A run that was only too short was fine on heart rate.
  const status = grade.reason === 'short_run' ? 'on_target' : grade.verdict;
  if (grade.segmentSeconds !== null) {
    const inKm = grade.targetMetres !== null;
    const notes = [inKm
      ? `${km(rules.workoutStretch * grade.targetMetres)} km needed`
      : `${minutes(rules.workoutStretch * grade.targetSeconds)} min needed`];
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
    const notes = [`${Math.round(rules.easyInBand * 100)}% needed, at most ${Math.round(rules.easyTooHard * 100)}% above`];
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
      {grade.verdict === 'not_judged' && <p className="grade-checks__reason">{explainHeartRate(grade)}</p>}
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
 * What the run was for and how well it did that, with the numbers behind it.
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
        <Verdict verdict={grade.verdict} />
      </p>
      <p className="activity-page__note">
        {explainGrade(grade)}
        {grade.runCount > 1 && ` ${grade.runCount} runs together.`}
      </p>
      <p className="activity-page__note">
        {bookTerm(purpose)
          ? `In Pete Pfitzinger's Advanced Marathoning: ${bookTerm(purpose)}.`
          : "Run types from Pete Pfitzinger's Advanced Marathoning."}
      </p>
    </section>
  );
}
