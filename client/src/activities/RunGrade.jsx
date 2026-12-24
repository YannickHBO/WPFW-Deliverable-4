import { runTypeName } from './activityFormat.js';

// The verdict as a word with an icon in a status colour: the word carries the meaning, the colour only helps.
const verdicts = {
  on_target: { label: 'On target', glyph: 'M5 10.5l3 3 7-7' },
  partly: { label: 'Partly', glyph: 'M5 10h10' },
  off_target: { label: 'Off target', glyph: 'M6 6l8 8M14 6l-8 8' },
  not_judged: { label: 'Not graded', glyph: 'M7 10h6' }
};

const share = (part, whole) => `${Math.round((part / whole) * 100)}%`;
const minutes = (seconds) => Math.round(seconds / 60);

/** "133–149 bpm", or "138 bpm or lower" for recovery runs, which have no bottom. */
function band(grade) {
  return grade.bandMinBpm === null
    ? `${grade.bandMaxBpm} bpm or lower`
    : `${grade.bandMinBpm}–${grade.bandMaxBpm} bpm`;
}

/** The numbers behind the verdict, in one sentence. */
export function explainGrade(grade) {
  switch (grade.reason) {
    case 'no_heart_rate': return 'No heart rate to grade it by.';
    case 'intervals': return 'Intervals are too short to grade by heart rate.';
    case 'race': return 'Races aren\'t graded.';
    default: break;
  }

  if (grade.segmentSeconds !== null) {
    const stretch = `${minutes(grade.segmentSeconds)} of ${minutes(grade.targetSeconds)} minutes in one stretch at ${band(grade)}.`;
    if (grade.reason === 'harder') return `${stretch} Mostly above the band.`;
    if (grade.reason === 'easier') return `${stretch} Mostly below the band.`;
    return stretch;
  }

  const after = grade.skippedSeconds > 0 ? `, after the first ${minutes(grade.skippedSeconds)} minutes` : '';
  const main = `${share(grade.inBandSeconds, grade.countedSeconds)} of the time at ${band(grade)}${after}.`;
  if (grade.verdict === 'on_target') return main;
  if (grade.reason === 'harder') return `${main} ${share(grade.aboveSeconds, grade.countedSeconds)} above it.`;
  return `${main} ${share(grade.belowSeconds, grade.countedSeconds)} below it.`;
}

export function Verdict({ verdict }) {
  const { label, glyph } = verdicts[verdict];
  return (
    <span className={`run-verdict run-verdict--${verdict}`}>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <circle cx="10" cy="10" r="9" className="run-verdict__disc" />
        <path d={glyph} className="run-verdict__glyph" />
      </svg>
      {label}
    </span>
  );
}

/**
 * What the run was for and how well it did that, with the numbers behind it.
 * @param control for an editor: a select in place of the run type's name
 */
export default function RunGrade({ purpose, isEstimated, grade, control }) {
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
        <Verdict verdict={grade.verdict} />
      </p>
      <p className="activity-page__note">{explainGrade(grade)}</p>
      <p className="activity-page__note">Run types from Pete Pfitzinger's Advanced Marathoning.</p>
    </section>
  );
}
