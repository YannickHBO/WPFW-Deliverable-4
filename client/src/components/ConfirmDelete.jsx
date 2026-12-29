import { useEffect, useId, useRef, useState } from 'react';
import { say, useT } from '../language.js';

/**
 * A Delete button that first asks for confirmation. Uses the browser's own <dialog>: it keeps the keyboard focus
 * inside and closes with Esc.
 * @param what the name of the item in the language of the page, e.g. 'the project "Movie Database"' or
 *   'het project "Filmdatabase"'
 * @param onDelete () => Promise: deletes the item and leaves the page
 */
export default function ConfirmDelete({ what, onDelete }) {
  const t = useT();
  const dialogRef = useRef(null);
  const titleId = useId(); // A page can have more than one, such as the leaderboard of the quiz.
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // An open dialog must not survive when the page is left.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog.close();
  }, []);

  function open() {
    setError('');
    dialogRef.current.showModal();
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      await onDelete();
    } catch (problem) {
      setError(problem.text ?? problem.message);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="button button--danger" onClick={open}>
        {t('Delete', 'Verwijderen')}
      </button>
      <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby={titleId}>
        <h2 id={titleId}>{t(`Delete ${what}?`, `${what[0].toUpperCase()}${what.slice(1)} verwijderen?`)}</h2>
        <p>{t('This cannot be undone.', 'Dit kan niet ongedaan worden gemaakt.')}</p>
        <p className="form-message is-error" role="alert">{say(error)}</p>
        <div className="actions">
          {/* First, so it has the focus: pressing Enter by accident deletes nothing. */}
          <button type="button" className="button button--secondary" onClick={() => dialogRef.current.close()}>
            {t('Keep it', 'Niet verwijderen')}
          </button>
          <button type="button" className="button button--danger" onClick={handleDelete} disabled={busy}>
            {busy ? t('Deleting...', 'Verwijderen...') : t('Yes, delete', 'Ja, verwijderen')}
          </button>
        </div>
      </dialog>
    </>
  );
}
