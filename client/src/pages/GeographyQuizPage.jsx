import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { getLeaderboard, removeFromLeaderboard, submitScore } from '../api/quiz.js';
import { useAuth } from '../auth/AuthContext.jsx';
import BarIcon from '../components/BarIcon.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { translate, useT } from '../language.js';
import HowToPlay from '../quiz/HowToPlay.jsx';
import Leaderboard from '../quiz/Leaderboard.jsx';
import NicknameForm from '../quiz/NicknameForm.jsx';
import QuizMap from '../quiz/QuizMap.jsx';
import { areaName, formatClock, formatTime, indexMap, isArrowKey, neighbour } from '../quiz/quizHelpers.js';
import { regionBySlug, regions } from '../quiz/regions.js';
import { playCorrect, playWrong, unlockSound } from '../quiz/sounds.js';
import NotFoundPage from './NotFoundPage.jsx';

/** All codes of the map in a new random order (Fisher-Yates). */
function shuffled(areas) {
  const codes = areas.map((area) => area.code);
  for (let i = codes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [codes[i], codes[j]] = [codes[j], codes[i]];
  }
  return codes;
}

/** Good enough for the top 10: better than number 10, or there are fewer than 10. Without a list, let them try. */
function qualifies(result, board) {
  if (result.correct === 0) return false;
  if (!board || board.length < 10) return true;
  const last = board[board.length - 1];
  return result.correct > last.correct || (result.correct === last.correct && result.timeMs < last.timeMs);
}

const capitalise = (word) => word[0].toUpperCase() + word.slice(1);

/** The running clock, in whole seconds. Stands still at pausedAt while the game is paused. */
function Clock({ startedAt, pausedAt }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (pausedAt !== null) return undefined;
    const timer = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(timer);
  }, [pausedAt]);
  return formatClock((pausedAt ?? now) - startedAt);
}

/**
 * The line under the map after an answer. The next one is only for screen readers: everyone else sees it above the
 * map. nameOf: the name of a code in the language of the page.
 */
function feedbackText(nameOf, pick, next) {
  if (!pick) return '';
  const t = translate;
  const answer = pick.correct
    ? t(`Correct: ${nameOf(pick.target)}.`, `Goed: ${nameOf(pick.target)}.`)
    : t(
      `That was ${nameOf(pick.code)}. ${nameOf(pick.target)} is striped.`,
      `Dat was ${nameOf(pick.code)}. ${nameOf(pick.target)} is gestreept.`
    );
  return (
    <>
      {answer}
      {next && <span className="is-visually-hidden">{t(` Next: ${nameOf(next)}.`, ` Volgende: ${nameOf(next)}.`)}</span>}
    </>
  );
}

/**
 * Loads the map file of a region: each map is its own download (quiz/regions.js).
 * @returns {{map:object|null, failed:boolean, retry:() => void}}
 */
function useRegionMap(region) {
  const [map, setMap] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    region.load().then(
      (module) => current && setMap(indexMap(module)),
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [region, attempt]);

  return { map, failed, retry: () => setAttempt((n) => n + 1) };
}

/**
 * /play/us-states, /play/europe and /play/africa: a state or country is named above the map and the player clicks it.
 * One try each; the clock runs from Start to the last answer. The whole game runs in the browser; only a result with
 * a name goes to the API, on the leaderboard of that map. A made-up result could be sent that way too: an Editor or
 * Admin removes it from the leaderboard.
 */
export default function GeographyQuizPage() {
  const region = regionBySlug[useParams().region];
  if (!region) return <NotFoundPage />;
  // Another map is a new game: the key starts everything below from scratch.
  return <Quiz key={region.slug} region={region} />;
}

function Quiz({ region }) {
  const t = useT();
  useDocumentTitle(t(`${region.name[0]} quiz`, `Quiz: ${region.name[1]}`));
  const { canEdit } = useAuth();
  const leaderboard = useApiData(getLeaderboard, region.slug);
  const { map, failed, retry } = useRegionMap(region);

  const [phase, setPhase] = useState('idle'); // idle | playing | finished
  const [order, setOrder] = useState([]); // the codes in the order they are asked
  const [answers, setAnswers] = useState([]); // the clicked code per asked one, in order
  const [lastPick, setLastPick] = useState(null); // { code, target, correct }
  const [startedAt, setStartedAt] = useState(0);
  const [pausedAt, setPausedAt] = useState(null); // when the pause began; null while the clock runs
  const [result, setResult] = useState(null);
  const [namedId, setNamedId] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [showClock, setShowClock] = useState(true);
  const [soundOn, setSoundOn] = useState(true);

  const mapRef = useRef(null);
  const resultRef = useRef(null);
  const resumeRef = useRef(null);

  const target = phase === 'playing' ? order[answers.length] : null;
  const resolved = useMemo(
    () => Object.fromEntries(answers.map((code, i) => [order[i], code === order[i] ? 'correct' : 'missed'])),
    [answers, order]
  );
  const correctSoFar = Object.values(resolved).filter((value) => value === 'correct').length;

  // Keyboard players go straight to the map; after the game, to the result.
  useEffect(() => {
    if (phase === 'playing') mapRef.current.focus({ preventScroll: true });
    if (phase === 'finished') resultRef.current?.focus();
  }, [phase]);

  // A pause hides the map. If the keyboard was on it, it goes to Resume instead of back to the top of the page.
  const isPlaying = phase === 'playing';
  const isPaused = isPlaying && pausedAt !== null;
  useEffect(() => {
    const focused = document.activeElement;
    if (isPaused && (focused === mapRef.current || focused === document.body)) {
      resumeRef.current?.focus({ preventScroll: true });
    }
  }, [isPaused]);

  /** Start, Restart during a game and Play again: a new order, an empty map and the clock from zero. */
  function start() {
    unlockSound(); // Inside the click: browsers only allow sound after one.
    setOrder(shuffled(map.areas));
    setAnswers([]);
    setLastPick(null);
    setResult(null);
    setNamedId(null);
    setStartedAt(performance.now());
    setPausedAt(null);
    setPhase('playing');
  }

  /**
   * Pause stops the clock and hides the map, so a pause can't be used to look for the answer. Resume moves the start
   * forward by the length of the pause: the time of the game leaves the pause out.
   */
  function pause() {
    setPausedAt((paused) => paused ?? performance.now()); // A second pause keeps the moment of the first.
  }

  // Another tab, another app or a locked phone pauses the game, so the clock doesn't run on in the background.
  // Coming back doesn't resume by itself: the player presses Resume when ready.
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const pauseWhenHidden = () => {
      if (document.visibilityState === 'hidden') pause();
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, [phase]);

  function resume({ focusMap = false } = {}) {
    setStartedAt((start) => start + (performance.now() - pausedAt));
    setPausedAt(null);
    // The Resume button on the map disappears with the pause: then the keyboard goes to the map.
    if (focusMap) requestAnimationFrame(() => mapRef.current?.focus({ preventScroll: true }));
  }

  function pick(code) {
    // One that has already been asked is never the answer anymore: a click on it doesn't count.
    if (phase !== 'playing' || pausedAt !== null || resolved[code]) return;
    const next = [...answers, code];
    const correct = code === target;
    setAnswers(next);
    setLastPick({ code, target, correct });
    if (soundOn) (correct ? playCorrect : playWrong)();
    if (next.length === order.length) {
      const correctCount = next.filter((answer, i) => answer === order[i]).length;
      setResult({ correct: correctCount, total: order.length, timeMs: Math.round(performance.now() - startedAt) });
      setPhase('finished');
    }
  }

  function handleMapKey(event) {
    if (pausedAt !== null) return;
    if (isArrowKey(event.key)) {
      event.preventDefault(); // The page doesn't scroll.
      setCursor((current) => (current ? neighbour(map, current, event.key) : region.start));
    } else if ((event.key === 'Enter' || event.key === ' ') && cursor) {
      event.preventDefault();
      pick(cursor);
    }
  }

  async function saveName(nickname) {
    const entry = await submitScore(region.slug, { nickname, correct: result.correct, timeMs: result.timeMs });
    setNamedId(entry.id);
    leaderboard.reload();
  }

  async function removeEntry(entry) {
    await removeFromLeaderboard(region.slug, entry.id);
    leaderboard.reload();
  }

  const wrongPick = lastPick && !lastPick.correct ? lastPick.code : null;
  const nameOf = (code) => areaName(map.byCode[code], region);
  const units = t(...region.units);

  let mapArea;
  if (map) {
    mapArea = (
      <QuizMap
        map={map}
        label={t(...region.mapLabel)}
        mapRef={mapRef}
        resolved={resolved}
        cursor={isPlaying ? cursor : null}
        wrongPick={isPlaying ? wrongPick : null}
        playing={isPlaying}
        onPick={pick}
        onKeyDown={handleMapKey}
        describedBy="quiz-keys"
      />
    );
  } else if (failed) {
    mapArea = (
      <div className="quiz__map-message" data-crystal="quiz-map" role="alert">
        <p>{t('Could not load the map.', 'De kaart kon niet worden geladen.')}</p>
        <button type="button" className="button button--secondary" onClick={retry}>
          {t('Try again', 'Opnieuw proberen')}
        </button>
      </div>
    );
  } else {
    mapArea = (
      <p className="quiz__map-message" data-crystal="quiz-map" role="status">
        {t('Loading the map...', 'De kaart laden...')}
      </p>
    );
  }

  return (
    <main className="page-content quiz-page">
      <h1>{t('Geography Quiz', 'Topografiequiz')}</h1>
      <p className="page-intro">
        {t(
          'Pick a map, then find every state or country on it, as fast as you can.',
          'Kies een kaart en vind daarop zo snel mogelijk elke staat of elk land.'
        )}
      </p>

      {/* A link per map: another map is another address, with its own leaderboard. */}
      <nav className="quiz-regions" aria-label={t('Maps', 'Kaarten')}>
        {regions.map((other) => (
          <NavLink key={other.slug} to={`/play/${other.slug}`} className="quiz-regions__link">
            {t(...other.name)}
          </NavLink>
        ))}
      </nav>

      {/* How to play, the game, then the leaderboard: the order on a phone. A wide screen puts the leaderboard
          left of the map, under How to play (styles.css). */}
      <div className="quiz">
        <aside className="quiz__help-area" aria-label={t('How to play', 'Zo speel je')}>
          <HowToPlay region={region} keysId="quiz-keys" />
        </aside>

        <section className="quiz__game" aria-label={t('Game', 'Spel')}>
          <div className="quiz__bar">
            <p className="quiz__prompt">
              {isPlaying ? (
                <>{t('Find', 'Zoek')} <strong>{nameOf(target)}</strong></>
              ) : (
                t(`${region.count} ${units}, one at a time.`, `${region.count} ${units}, één voor één.`)
              )}
            </p>
            <button type="button" className={isPlaying ? 'button button--secondary' : 'button'} onClick={start} disabled={!map}>
              {{ playing: t('Restart', 'Opnieuw beginnen'), finished: t('Play again', 'Nog een keer') }[phase] ?? 'Start'}
            </button>
          </div>
          <div className="quiz__controls">
            {isPlaying && (
              <>
                {/* "12/50" on screen; screen readers get the words. */}
                <span>
                  <span className="is-visually-hidden">
                    {capitalise(t(...region.unit))} {answers.length + 1} {t('of', 'van')} {order.length}
                  </span>
                  <span aria-hidden="true">{answers.length + 1}/{order.length}</span>
                </span>
                <span>{correctSoFar} {t('correct', 'goed')}</span>
                {showClock && (
                  <span className="quiz__clock"><Clock key={startedAt} startedAt={startedAt} pausedAt={pausedAt} /></span>
                )}
              </>
            )}
            <span className="quiz__toggles">
              {/* Pause and play: the usual media buttons, which show what a click does. */}
              {isPlaying && (
                <button type="button" className="quiz__toggle" onClick={() => (isPaused ? resume() : pause())}>
                  <BarIcon name={isPaused ? 'play' : 'pause'} className="quiz__toggle-icon" />
                  <span className="quiz__toggle-label">{isPaused ? t('Resume', 'Verder') : t('Pause', 'Pauze')}</span>
                </button>
              )}
              {isPlaying && (
                <button type="button" className="quiz__toggle" onClick={() => setShowClock(!showClock)}>
                  <BarIcon name={showClock ? 'clock' : 'noClock'} className="quiz__toggle-icon" />
                  <span className="quiz__toggle-label">{showClock ? t('Hide clock', 'Klok verbergen') : t('Show clock', 'Klok tonen')}</span>
                </button>
              )}
              <button type="button" className="quiz__toggle" onClick={() => setSoundOn(!soundOn)}>
                <BarIcon name={soundOn ? 'sound' : 'noSound'} className="quiz__toggle-icon" />
                <span className="quiz__toggle-label">{soundOn ? t('Mute', 'Geluid uit') : t('Unmute', 'Geluid aan')}</span>
              </button>
            </span>
          </div>

          <div className={`quiz__map${isPaused ? ' is-paused' : ''}`}>
            {mapArea}
            {isPaused && (
              <div className="quiz__paused" data-crystal="quiz-map" /* the map's crystal: pausing keeps the outline */>
                <p>{t('Paused', 'Gepauzeerd')}</p>
                <button ref={resumeRef} type="button" className="button" onClick={() => resume({ focusMap: true })}>
                  {t('Resume', 'Verder')}
                </button>
              </div>
            )}
          </div>
          <p className="quiz__rotate-hint">
            {t('Turn your phone sideways for a bigger map.', 'Draai je telefoon een kwartslag voor een grotere kaart.')}
          </p>

          {/* While paused, the panel on the map says so; this line only tells screen readers. */}
          <p className="quiz__feedback" role="status">
            {isPaused ? (
              <span className="is-visually-hidden">{t('Paused. The clock has stopped.', 'Gepauzeerd. De klok staat stil.')}</span>
            ) : (
              isPlaying && feedbackText(nameOf, lastPick, target)
            )}
          </p>

          {phase === 'finished' && result && (
            <div className="quiz-result">
              <h2 ref={resultRef} tabIndex={-1}>
                {result.correct === result.total
                  ? t(`All ${result.total} ${units} in ${formatTime(result.timeMs)}`, `Alle ${result.total} ${units} in ${formatTime(result.timeMs)}`)
                  : `${result.correct}/${result.total} ${units}`}
              </h2>
              {result.correct < result.total && <p>{t('Time', 'Tijd')}: {formatTime(result.timeMs)}</p>}
              {namedId ? (
                <p>{t("You're in the top 10.", 'Je staat in de top 10.')}</p>
              ) : qualifies(result, leaderboard.data) ? (
                <>
                  <p>Top 10!</p>
                  <NicknameForm onSave={saveName} />
                </>
              ) : (
                <p>{t('Not in the top 10 this time.', 'Deze keer niet in de top 10.')}</p>
              )}
            </div>
          )}

          <p className="quiz__credit">
            {t('Map', 'Kaart')}:{' '}
            <a className="text-link" href={region.credit.url} target="_blank" rel="noreferrer">
              {region.credit.name}
              <span className="is-visually-hidden"> {t('(opens in a new tab)', '(opent in een nieuw tabblad)')}</span>
            </a>
            , {t('public domain', 'publiek domein')}.
          </p>
        </section>

        <aside className="quiz__board-area" aria-label={t('Leaderboard', 'Scorebord')}>
          <Leaderboard leaderboard={leaderboard} total={region.count} highlightId={namedId}
            onRemove={canEdit ? removeEntry : undefined} />
        </aside>
      </div>

      <p className="detail-page__back">
        <Link to="/projects" className="text-link">{t('Back to all projects', 'Terug naar alle projecten')}</Link>
      </p>
    </main>
  );
}
