import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { finishGame, getLeaderboard, nameGame, removeFromLeaderboard, startGame } from '../api/quiz.js';
import { useAuth } from '../auth/AuthContext.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import Leaderboard from '../quiz/Leaderboard.jsx';
import NicknameForm from '../quiz/NicknameForm.jsx';
import UsMap from '../quiz/UsMap.jsx';
import { formatClock, formatTime, isArrowKey, neighbour, stateByCode } from '../quiz/quizHelpers.js';

/** The clock while playing. Only for the player: the server measures the time that counts. */
function Clock({ startedAt }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return formatClock(now - startedAt);
}

/** What the screen reader says after an answer, and which state comes next. */
function feedbackText(pick, next) {
  if (!pick) return '';
  const answer = pick.correct
    ? `Correct: ${stateByCode[pick.target].name}.`
    : `Not quite: that was ${stateByCode[pick.code].name}. ${stateByCode[pick.target].name} now has stripes.`;
  return next ? `${answer} Next: find ${stateByCode[next].name}.` : answer;
}

/**
 * /play/us-states: a state is named above the map and the player clicks it. One try per state; the clock runs from
 * Start to the last state. The browser says right away whether a click is correct; the server picks the order of
 * the states, measures the time and counts again at the end, so a made-up result can't reach the leaderboard.
 */
export default function UsStatesQuizPage() {
  useDocumentTitle('US States Quiz');
  const { canEdit } = useAuth();
  const leaderboard = useApiData(getLeaderboard);

  const [phase, setPhase] = useState('idle'); // idle | starting | playing | finishing | finished
  const [game, setGame] = useState(null); // { id, states }
  const [answers, setAnswers] = useState([]); // the clicked state per asked state, in order
  const [lastPick, setLastPick] = useState(null); // { code, target, correct }
  const [startedAt, setStartedAt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [namedId, setNamedId] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [showClock, setShowClock] = useState(true);

  const mapRef = useRef(null);
  const resultRef = useRef(null);

  const target = phase === 'playing' ? game.states[answers.length] : null;
  const resolved = useMemo(
    () => Object.fromEntries(answers.map((code, i) => [game.states[i], code === game.states[i] ? 'correct' : 'missed'])),
    [answers, game]
  );
  const correctSoFar = Object.values(resolved).filter((value) => value === 'correct').length;

  // Keyboard players go straight to the map; after the game, to the result.
  useEffect(() => {
    if (phase === 'playing') mapRef.current.focus({ preventScroll: true });
    if (phase === 'finished') resultRef.current?.focus();
  }, [phase]);

  async function start() {
    setPhase('starting');
    setError('');
    try {
      const newGame = await startGame();
      setGame(newGame);
      setAnswers([]);
      setLastPick(null);
      setResult(null);
      setNamedId(null);
      setStartedAt(performance.now());
      setPhase('playing');
    } catch (problem) {
      setError(problem.status === 429
        ? 'A lot of games were started in the last hour. Try again later.'
        : 'The game could not be started. The server may still be starting up: wait a moment and try again.');
      setPhase(result ? 'finished' : 'idle');
    }
  }

  async function finish(allAnswers) {
    setPhase('finishing');
    try {
      setResult(await finishGame(game.id, allAnswers));
    } catch {
      setError('Your answers could not be checked, so this game has no result. Try another game.');
    }
    setPhase('finished');
  }

  function pick(code) {
    // A state that has already been asked is never the answer anymore: a click on it doesn't count.
    if (phase !== 'playing' || resolved[code]) return;
    const next = [...answers, code];
    setAnswers(next);
    setLastPick({ code, target, correct: code === target });
    if (next.length === game.states.length) finish(next);
  }

  function handleMapKey(event) {
    if (isArrowKey(event.key)) {
      event.preventDefault(); // The page doesn't scroll.
      setCursor((current) => (current ? neighbour(current, event.key) : 'KS')); // Kansas: the middle of the map.
    } else if ((event.key === 'Enter' || event.key === ' ') && cursor) {
      event.preventDefault();
      pick(cursor);
    }
  }

  async function saveName(nickname) {
    await nameGame(game.id, nickname);
    setNamedId(game.id);
    leaderboard.reload();
  }

  async function removeEntry(entry) {
    await removeFromLeaderboard(entry.id);
    leaderboard.reload();
  }

  const isPlaying = phase === 'playing';
  const wrongPick = lastPick && !lastPick.correct ? lastPick.code : null;

  return (
    <main className="page-content quiz-page">
      <h1>US States Quiz</h1>
      <p className="page-intro">
        Click the state that is named above the map. One try per state; the clock runs from Start to the last state.
      </p>

      <div className="quiz">
        <aside className="quiz__side" aria-label="Leaderboard">
          <Leaderboard leaderboard={leaderboard} highlightId={namedId} onRemove={canEdit ? removeEntry : undefined} />
        </aside>

        <section className="quiz__game" aria-label="Game">
          <div className="quiz__bar">
            {isPlaying ? (
              <>
                <p className="quiz__prompt">
                  Find <strong>{stateByCode[target].name}</strong>
                </p>
                <p className="quiz__stats">
                  <span>State {answers.length + 1} of {game.states.length}</span>
                  <span>{correctSoFar} correct</span>
                  {showClock && <span className="quiz__clock"><Clock startedAt={startedAt} /></span>}
                  <button type="button" className="quiz__clock-toggle" onClick={() => setShowClock(!showClock)}>
                    {showClock ? 'Hide clock' : 'Show clock'}
                  </button>
                </p>
              </>
            ) : (
              <>
                <p className="quiz__prompt">
                  {phase === 'finishing' ? 'Checking your answers...' : 'All 50 states, one at a time.'}
                </p>
                {phase !== 'finishing' && (
                  <button type="button" className="button" onClick={start} disabled={phase === 'starting'}>
                    {phase === 'starting' ? 'Starting...' : phase === 'finished' ? 'Play again' : 'Start'}
                  </button>
                )}
              </>
            )}
          </div>

          <p id="quiz-keys" className="is-visually-hidden">
            With a keyboard: the arrow keys move between states and Enter chooses the state.
          </p>
          <UsMap
            mapRef={mapRef}
            resolved={resolved}
            cursor={isPlaying ? cursor : null}
            wrongPick={isPlaying ? wrongPick : null}
            playing={isPlaying}
            onPick={pick}
            onKeyDown={handleMapKey}
            describedBy="quiz-keys"
          />
          <p className="quiz__rotate-hint">Tip: turn your phone sideways for a bigger map.</p>

          <p className="quiz__feedback" role="status">
            {isPlaying ? feedbackText(lastPick, target) : ''}
          </p>
          <p className="form-message is-error" role="alert">{error}</p>

          {phase === 'finished' && result && (
            <div className="quiz-result">
              <h2 ref={resultRef} tabIndex={-1}>
                {result.correct === result.total
                  ? `All ${result.total} states in ${formatTime(result.timeMs)}`
                  : `${result.correct} out of ${result.total} states`}
              </h2>
              {result.correct < result.total && <p>Time: {formatTime(result.timeMs)}</p>}
              {namedId ? (
                <p>Your name is on the leaderboard.</p>
              ) : result.qualifies ? (
                <>
                  <p>That is a top 10 result!</p>
                  <NicknameForm onSave={saveName} />
                </>
              ) : (
                <p>
                  {result.timeMs < 15000
                    ? 'That was faster than a person can click, so this result stays off the leaderboard.'
                    : 'Not enough for the top 10 this time.'}
                </p>
              )}
            </div>
          )}

          <p className="quiz__credit">
            Map: <a className="text-link" href="https://commons.wikimedia.org/wiki/File:Blank_US_Map_(states_only).svg"
              target="_blank" rel="noreferrer">Blank US Map by Heitordp<span className="is-visually-hidden"> (opens in a new tab)</span></a>, public domain.
          </p>
        </section>
      </div>

      <p className="detail-page__back">
        <Link to="/projects" className="text-link">Back to all projects</Link>
      </p>
    </main>
  );
}
