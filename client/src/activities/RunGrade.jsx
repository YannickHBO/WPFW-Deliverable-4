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
