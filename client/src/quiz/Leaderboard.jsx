import { useState } from 'react';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import { formatScore } from './quizHelpers.js';

/**
 * The public top 10: left of the map on a wide screen, below it on a narrow one. Open on a wide screen, closed on a phone.
 * Shows the list it has while it loads a newer one, so it doesn't jump after a name is added.
 * @param leaderboard what useApiData returns for getLeaderboard
 * @param highlightId the game of this visitor, if it is on the list
 * @param onRemove (entry) => Promise; only given to an Editor or Admin
 */
export default function Leaderboard({ leaderboard, highlightId, onRemove }) {
  const { data, status, reload } = leaderboard;
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 701px)').matches);

  let content;
  if (data?.length) {
    content = (
      <ol className="quiz-board__list">
        {data.map((entry) => (
          <li key={entry.id} className={entry.id === highlightId ? 'is-mine' : undefined}>
            <div className="quiz-board__row">
              <span className="quiz-board__name">
                {entry.nickname}
                {entry.id === highlightId && ' (you)'}
              </span>
              <span className="quiz-board__score">
                {entry.correct === entry.total && <span className="is-visually-hidden">all {entry.total} in </span>}
                {formatScore(entry)}
              </span>
              {onRemove && (
                <span className="quiz-board__remove">
                  <ConfirmDelete what={`the result of "${entry.nickname}"`} onDelete={() => onRemove(entry)} />
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    );
  } else if (status === 'error') {
    content = (
      <div className="quiz-board__message" role="alert">
        <p>Could not load the leaderboard.</p>
        <button type="button" className="button button--secondary" onClick={reload}>Try again</button>
      </div>
    );
  } else {
    content = (
      <p className="quiz-board__message" role="status">
        {status === 'loading' ? 'Loading the leaderboard...' : 'No results yet. Be the first!'}
      </p>
    );
  }

  return (
    <details className="quiz-board" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Top 10</summary>
      {content}
      <p className="quiz-board__rule">Most states first, then the fastest. A time is shown for 50 out of 50.</p>
    </details>
  );
}
