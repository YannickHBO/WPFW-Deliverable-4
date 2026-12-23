import { useEffect, useId, useRef, useState } from 'react';

/**
 * A Delete button that first asks for confirmation. Uses the browser's own <dialog>: it keeps the keyboard focus
 * inside and closes with Esc.
 * @param what the name of the item, e.g. 'the project "Movie Database"'
 * @param onDelete () => Promise: deletes the item and leaves the page
 */
export default function ConfirmDelete({ what, onDelete }) {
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
      setError(problem.message);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="button button--danger" onClick={open}>
        Delete
      </button>
      <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby={titleId}>
        <h2 id={titleId}>Delete {what}?</h2>
        <p>This cannot be undone.</p>
        <p className="form-message is-error" role="alert">{error}</p>
        <div className="actions">
          {/* First, so it has the focus: pressing Enter by accident deletes nothing. */}
          <button type="button" className="button button--secondary" onClick={() => dialogRef.current.close()}>
            Keep it
          </button>
          <button type="button" className="button button--danger" onClick={handleDelete} disabled={busy}>
            {busy ? 'Deleting...' : 'Yes, delete'}
          </button>
        </div>
      </dialog>
    </>
  );
}
