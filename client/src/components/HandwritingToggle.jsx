import { applyHandwriting, useHandwriting, useHandwritingTried } from '../handwriting.js';

/**
 * Bottom right on every page, once the visitor has pressed "try it" on the Hanepoten project: switches the site
 * between my handwriting and the normal font, for the rest of the visit.
 */
export default function HandwritingToggle() {
  const on = useHandwriting();
  const tried = useHandwritingTried();
  if (!tried) return null;

  return (
    <button type="button" className="handwriting-toggle" aria-pressed={on} onClick={() => applyHandwriting(!on)}>
      <span className="handwriting-toggle__sample" aria-hidden="true">Aa</span> my handwriting
    </button>
  );
}
