import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { demoPaths, tourSteps, useDemo } from './demoState.js';

/**
 * On every page of the demo: that it is one, how far the visitor got (a dot per step), and only the next thing to try,
 * large. When that happens on another page, the step is a link there.
 */
export default function DemoTour() {
  const { done, mark, reset } = useDemo();
  const { pathname } = useLocation();
  const next = tourSteps.find((step) => !done.has(step.key));

  // The score is the last step: seeing the plans page is doing it.
  useEffect(() => {
    if (pathname === demoPaths.plans) mark('score');
  }, [pathname, mark]);

  return (
    <div className="demo-card">
      <span className="demo-card__tag">Demo</span>
      <span className="demo-card__note">Made-up data · nothing is saved</span>
      <ol className="demo-card__dots" aria-label={`Tried ${done.size} of ${tourSteps.length}`}>
        {tourSteps.map((step) => (
          <li key={step.key} className={done.has(step.key) ? 'is-done' : undefined}>
            <span className="is-visually-hidden">{step.text}{done.has(step.key) ? ', done' : ''}</span>
          </li>
        ))}
      </ol>
      <p className="demo-card__step" aria-live="polite">
        {!next && 'Thanks for trying the demo!'}
        {next && (pathname === next.path
          ? next.text
          : <Link to={next.path} className="demo-card__link">{next.text} <span aria-hidden="true">→</span></Link>)}
      </p>
      <button type="button" className="demo-card__reset" onClick={reset}>Reset</button>
      <Link to="/projects" className="demo-card__reset">Back to projects</Link>
    </div>
  );
}
