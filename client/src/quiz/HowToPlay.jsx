import { useT } from '../language.js';

/**
 * The rules and the keys, at the top of the quiz. Closed it is one line, so it hardly pushes the map down. The keyboard line has an id:
 * the map refers to it (aria-describedby), also while this panel is closed.
 * @param region the map being played (quiz/regions.js)
 */
export default function HowToPlay({ region, keysId }) {
  const t = useT();
  return (
    <details className="quiz-help">
      <summary>{t('How to play', 'Zo speel je')}</summary>
      <ul className="quiz-help__body">
        <li>{t(...region.clickHint)}</li>
        <li>{t(...region.circleHint)}</li>
        <li id={keysId}>
          {t(
            'Keyboard: Tab to the map, arrow keys to move, Enter to choose.',
            'Toetsenbord: Tab naar de kaart, pijltjestoetsen om te bewegen, Enter om te kiezen.'
          )}
        </li>
        <li>{t('A top 10 result gets your 3 initials.', 'Een uitslag in de top 10 komt op het scorebord met je 3 initialen.')}</li>
      </ul>
    </details>
  );
}
