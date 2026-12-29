import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { demoPaths, tourSteps, useDemo } from './demoState.js';
import { useT } from '../language.js';

/**
 * On every page of the demo: that it is one, how far the visitor got (a dot per step), and only the next thing to try,
 * large. When that happens on another page, the step is a link there.
 */
export default function DemoTour() {
  const t = useT();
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
      <span className="demo-card__note">{t('Made-up data · nothing is saved', 'Verzonnen gegevens · er wordt niets opgeslagen')}</span>
      <ol className="demo-card__dots" aria-label={t(`Tried ${done.size} of ${tourSteps.length}`, `${done.size} van ${tourSteps.length} geprobeerd`)}>
        {tourSteps.map((step) => (
          <li key={step.key} className={done.has(step.key) ? 'is-done' : undefined}>
            <span className="is-visually-hidden">{t(...step.text)}{done.has(step.key) ? t(', done', ', gedaan') : ''}</span>
          </li>
        ))}
      </ol>
      <p className="demo-card__step" aria-live="polite">
        {!next && t('Thanks for trying the demo!', 'Bedankt voor het proberen van de demo!')}
        {next && (pathname === next.path
          ? t(...next.text)
          : <Link to={next.path} className="demo-card__link">{t(...next.text)} <span aria-hidden="true">→</span></Link>)}
      </p>
      <button type="button" className="demo-card__reset" onClick={reset}>{t('Reset', 'Opnieuw')}</button>
      <Link to="/projects" className="demo-card__reset">{t('Back to projects', 'Terug naar projecten')}</Link>
    </div>
  );
}
