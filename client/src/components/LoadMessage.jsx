/**
 * The message for every status except 'success'. `what` is the subject in the texts, e.g. "projects".
 * role="status" and role="alert" make screen readers announce the message when it appears.
 */
export default function LoadMessage({ status, what, onRetry }) {
  if (status === 'loading') {
    return <p className="load-message is-loading" role="status">Loading {what}...</p>;
  }
  if (status === 'empty') {
    return <p className="load-message" role="status">There are no {what} yet.</p>;
  }
  if (status === 'notfound') {
    return <p className="load-message" role="alert">This {what} does not exist. It may have been removed.</p>;
  }
  if (status === 'error') {
    return (
      <div className="load-message is-error" role="alert">
        <p>Could not load the {what}. The server may still be starting up: wait a moment and try again.</p>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return null;
}
