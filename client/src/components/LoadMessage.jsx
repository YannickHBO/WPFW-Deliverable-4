import { useLanguage } from '../language.js';

const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

/** The texts, per language. Dutch needs the noun with its article ("het project") to make whole sentences. */
const texts = {
  en: (what) => ({
    loading: `Loading ${what}...`,
    empty: `There are no ${what} yet.`,
    notfound: `This ${what} does not exist. It may have been removed.`,
    error: `Could not load the ${what}. The server may still be starting up: wait a moment and try again.`,
    retry: 'Try again'
  }),
  nl: (wat) => ({
    loading: `${capitalize(wat.replace(/^(de|het) /, ''))} laden...`,
    empty: `Er zijn nog geen ${wat.replace(/^(de|het) /, '')}.`,
    notfound: `${capitalize(wat)} bestaat niet of is verwijderd.`,
    error: `Het laden van ${wat} is mislukt. De server is misschien nog aan het opstarten: wacht even en probeer het opnieuw.`,
    retry: 'Opnieuw proberen'
  })
};

/**
 * The message for every status except 'success'. `what` is the subject in the texts, e.g. "projects"; whatNl is the
 * same in Dutch, with its article: "de projecten". role="status" and role="alert" make screen readers announce the
 * message when it appears.
 */
export default function LoadMessage({ status, what, whatNl, onRetry }) {
  const language = useLanguage();
  const text = language === 'nl' && whatNl ? texts.nl(whatNl) : texts.en(what);

  if (status === 'loading') {
    return <p className="load-message is-loading" role="status">{text.loading}</p>;
  }
  if (status === 'empty') {
    return <p className="load-message" role="status">{text.empty}</p>;
  }
  if (status === 'notfound') {
    return <p className="load-message" role="alert">{text.notfound}</p>;
  }
  if (status === 'error') {
    return (
      <div className="load-message is-error" role="alert">
        <p>{text.error}</p>
        <button type="button" className="button" onClick={onRetry}>
          {text.retry}
        </button>
      </div>
    );
  }
  return null;
}
