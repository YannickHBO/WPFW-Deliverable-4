/**
 * A longer explanation that stays closed until the visitor opens it. <details> is plain HTML: it works with the
 * keyboard, and a screen reader says whether it is open.
 * @param label what opens, e.g. "More about accessibility"
 */
export default function MoreAbout({ label, children }) {
  return (
    <details className="more-about">
      <summary>{label}</summary>
      {children}
    </details>
  );
}
