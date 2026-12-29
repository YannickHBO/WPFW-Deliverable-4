import { formatDecimal, formatNumber } from '../format.js';
import { translate as t, useLanguage } from '../language.js';
import { runTypeBookName, runTypeName } from './activityFormat.js';

// The verdict as a word with an icon in a status colour: the word carries the meaning, the colour only helps.
const verdicts = {
  on_target: { label: ['On target', 'Op schema'], glyph: 'M5 10.5l3 3 7-7' },
  partly: { label: ['Partly', 'Deels'], glyph: 'M5 10h10' },
  off_target: { label: ['Off target', 'Niet op schema'], glyph: 'M6 6l8 8M14 6l-8 8' },
  not_judged: { label: ['Not graded', 'Niet beoordeeld'], glyph: 'M7 10h6' }
};

/** The book's term when the plain name says something else ("Tempo run" is "Lactate threshold"). */
function bookTerm(purpose) {
  const term = runTypeBookName(purpose);
  return term && !runTypeName(purpose).toLowerCase().startsWith(term.toLowerCase()) ? term : null;
}

const share = (part, whole) => `${Math.round((part / whole) * 100)}%`;
const minutes = (seconds) => Math.round(seconds / 60);
const km = (metres) => formatDecimal(metres / 1000, 1);

export const verdictLabel = (verdict) => t(...verdicts[verdict].label);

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
    ? t(`${grade.bandMaxBpm} bpm or lower`, `${grade.bandMaxBpm} bpm of lager`)
    : `${grade.bandMinBpm}–${grade.bandMaxBpm} bpm`;
}

/** Why a run has no grade. */
const notGraded = {
  no_heart_rate: ['No heart rate to grade it by.', 'Geen hartslag om het op te beoordelen.'],
  intervals: ['Intervals are too short to grade by heart rate.', 'Intervallen zijn te kort om op hartslag te beoordelen.'],
  race: ['Races aren\'t graded.', 'Wedstrijden worden niet beoordeeld.']
};

const percent = (fraction) => `${Math.round(fraction * 100)}%`;

const kmRange = (min, max) =>
  (min === max || max === null ? formatNumber(min, 1) : `${formatNumber(min, 1)}–${formatNumber(max, 1)}`);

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
      label: t('Distance', 'Afstand'),
      goal: `${kmRange(grade.plannedKmMin, grade.plannedKmMax)} km`,
      done: `${km(grade.distanceM)} km`,
      status: judged ? (isShort ? 'partly' : 'on_target') : null,
      note: judged ? t(`${km(rules.shortRunShare * grade.plannedKmMin * 1000)} km needed`, `${km(rules.shortRunShare * grade.plannedKmMin * 1000)} km nodig`) : null
    });
  }
  if (!judged) return checks;

  // A run that was only too short was fine on heart rate.
  const status = grade.reason === 'short_run' ? 'on_target' : grade.verdict;
  if (grade.segmentSeconds !== null) {
    const inKm = grade.targetMetres !== null;
    const needed = inKm
      ? `${km(rules.workoutOnTargetShare * grade.targetMetres)} km`
      : `${minutes(rules.workoutOnTargetShare * grade.targetSeconds)} min`;
    const notes = [t(`${needed} needed`, `${needed} nodig`)];
    if (grade.marginBpm > 0 && grade.bandMinBpm !== null) {
      notes.push(t(`up to ${grade.marginBpm} bpm under counts`, `tot ${grade.marginBpm} bpm eronder telt mee`));
    }
    if (grade.reason === 'harder') notes.push(t('mostly above the band', 'vooral boven de zone'));
    if (grade.reason === 'easier') notes.push(t('mostly below the band', 'vooral onder de zone'));
    const goal = inKm ? `${km(grade.targetMetres)} km` : `${minutes(grade.targetSeconds)} min`;
    const done = inKm ? `${km(grade.segmentMetres)} km` : `${minutes(grade.segmentSeconds)} min`;
    checks.push({
      label: t('Heart rate', 'Hartslag'),
      goal: t(`${goal} at ${band(grade)}`, `${goal} op ${band(grade)}`),
      done: t(`${done} in one stretch`, `${done} aan één stuk`),
      status,
      note: notes.join(' · ')
    });
  } else {
    const notes = [t(
      `${percent(rules.easyInBandShare)} needed, at most ${percent(rules.easyTooHardShare)} above`,
      `${percent(rules.easyInBandShare)} nodig, hoogstens ${percent(rules.easyTooHardShare)} erboven`
    )];
    const above = share(grade.aboveSeconds, grade.countedSeconds);
    const below = share(grade.belowSeconds, grade.countedSeconds);
    if (grade.reason === 'harder') notes.push(t(`${above} was above`, `${above} zat erboven`));
    if (grade.reason === 'easier') notes.push(t(`${below} was below`, `${below} zat eronder`));
    if (grade.skippedSeconds > 0) {
      const skipped = minutes(grade.skippedSeconds);
      notes.push(t(`first ${skipped} min not counted`, `eerste ${skipped} min telt niet mee`));
    }
    const inBand = share(grade.inBandSeconds, grade.countedSeconds);
    checks.push({
      label: t('Heart rate', 'Hartslag'),
      goal: band(grade),
      done: t(`${inBand} of the time`, `${inBand} van de tijd`),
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
  useLanguage(); // Follows a switch of language.
  if (!grade) return <p className="grade-checks__reason">{t(...notGraded.no_heart_rate)}</p>;
  const checks = gradeChecks(grade);
  return (
    <div className="grade-checks">
      <p className="grade-checks__verdict">
        <Verdict verdict={grade.verdict} />
        {as && <span className="grade-checks__as">{t('as', 'als')} {as}</span>}
      </p>
      {grade.verdict === 'not_judged' && notGraded[grade.reason] && (
        <p className="grade-checks__reason">{t(...notGraded[grade.reason])}</p>
      )}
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
                  <span className="is-visually-hidden">{t('Goal: ', 'Doel: ')}</span>{check.goal}
                  {' '}<span aria-hidden="true">→</span><span className="is-visually-hidden">{t(', done: ', ', gedaan: ')}</span>{' '}
                  {check.done}
                </span>
                {check.note && <span className="grade-checks__note">{check.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {grade.runCount > 1 && (
        <p className="grade-checks__reason">{t(`${grade.runCount} runs together.`, `${grade.runCount} loopjes samen.`)}</p>
      )}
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
  useLanguage();
  return (
    <span className={`run-verdict run-verdict--${verdict}`}>
      <VerdictDisc verdict={verdict} />
      {verdictLabel(verdict)}
    </span>
  );
}

/**
 * What the run was for, then how well it did that: the verdict first and why, as on a plan day (GradeChecks).
 * @param control for an editor: a select in place of the run type's name
 * @param plan a link to the plan day the run was for
 */
export default function RunGrade({ purpose, isEstimated, grade, control, plan }) {
  useLanguage();
  return (
    <section className="activity-section run-grade">
      <h2>{t('Purpose', 'Doel')}</h2>
      <p className="run-grade__line">
        {control || (
          <>
            <strong>{runTypeName(purpose)}</strong>
            {isEstimated && <span className="activity-flag">{t('Estimated', 'Geschat')}</span>}
          </>
        )}
        {plan}
      </p>
      <GradeChecks grade={grade} />
      <p className="activity-page__note">
        {bookTerm(purpose)
          ? t(`In Pete Pfitzinger's Advanced Marathoning: ${bookTerm(purpose)}.`, `In Advanced Marathoning van Pete Pfitzinger: ${bookTerm(purpose)}.`)
          : t("Run types from Pete Pfitzinger's Advanced Marathoning.", 'Looptypes uit Advanced Marathoning van Pete Pfitzinger.')}
      </p>
    </section>
  );
}
