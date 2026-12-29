import { useState } from 'react';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import { useT } from '../language.js';
import { formatScore } from './quizHelpers.js';

/**
 * The public top 10: left of the map on a wide screen, below it on a narrow one. Starts open; the visitor can fold it.
 * Shows the list it has while it loads a newer one, so it doesn't jump after a name is added.
 * @param leaderboard what useApiData returns for getLeaderboard
 * @param total the number of states or countries on this map
 * @param highlightId the game of this visitor, if it is on the list
 * @param onRemove (entry) => Promise; only given to an Editor or Admin
 */
export default function Leaderboard({ leaderboard, total, highlightId, onRemove }) {
  const t = useT();
  const { data, status, reload } = leaderboard;
  const [open, setOpen] = useState(true);

  let content;
  if (data?.length) {
    content = (
      <ol className="quiz-board__list">
        {data.map((entry) => (
          <li key={entry.id} className={entry.id === highlightId ? 'is-mine' : undefined}>
            <div className="quiz-board__row">
              <span className="quiz-board__name">
                {entry.nickname}
                {entry.id === highlightId && t(' (you)', ' (jij)')}
              </span>
              <span className="quiz-board__score">
                {entry.correct === entry.total && <span className="is-visually-hidden">{t(`all ${entry.total} in `, `alle ${entry.total} in `)}</span>}
                {formatScore(entry)}
              </span>
              {onRemove && (
                <span className="quiz-board__remove">
                  <ConfirmDelete what={t(`the result of "${entry.nickname}"`, `de uitslag van "${entry.nickname}"`)} onDelete={() => onRemove(entry)} />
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
        <p>{t('Could not load the leaderboard.', 'Het scorebord kon niet worden geladen.')}</p>
        <button type="button" className="button button--secondary" onClick={reload}>
          {t('Try again', 'Opnieuw proberen')}
        </button>
      </div>
    );
  } else {
    content = (
      <p className="quiz-board__message" role="status">
        {status === 'loading' ? t('Loading...', 'Laden...') : t('No results yet. Be the first!', 'Nog geen uitslagen. Wees de eerste!')}
      </p>
    );
  }

  return (
    <details className="quiz-board" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Top 10</summary>
      {content}
      <p className="quiz-board__rule">
        {t(
          `Most correct first, then fastest. Times only for ${total}/${total}.`,
          `Meeste goed eerst, dan de snelste. Tijden alleen bij ${total}/${total}.`
        )}
      </p>
    </details>
  );
}
