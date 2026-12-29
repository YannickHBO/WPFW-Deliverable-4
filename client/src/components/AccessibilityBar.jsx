import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { applySettings, colours, defaults, readSettings, textSizes } from '../accessibility.js';
import { applyHandwriting } from '../handwriting.js';
import { applyLanguage, languages, useLanguage, useT } from '../language.js';
import useReadAloud from '../hooks/useReadAloud.js';
import BarIcon from './BarIcon.jsx';
import Magnifier from './Magnifier.jsx';

const colourLabels = (t) => ({ dark: t('Dark', 'Donker'), light: t('Light', 'Licht'), contrast: t('High contrast', 'Hoog contrast') });

// The on/off settings.
const readingToggles = (t) => ({
  readableFont: t('Readable font', 'Leesbaar lettertype'),
  textSpacing: t('Text spacing', 'Tekstafstand'),
  magnifier: t('Magnifier', 'Vergrootglas')
});
const pageToggles = (t) => ({
  hideImages: t('Hide images', 'Afbeeldingen verbergen'),
  largeCursor: t('Larger cursor', 'Grotere cursor'),
  noMotion: t('Stop motion', 'Beweging stoppen')
});

// Each language by its own name, in that language, so a visitor who can't read the other one still finds theirs.
const languageNames = { en: 'English', nl: 'Nederlands' };

/** The label is the button's name. styles.css shows it as a tooltip, or next to the icon when there is room. */
function BarButton({ name, label, className = '', children, ...props }) {
  return (
    <button type="button" className={`a11y-bar__button a11y-bar__button--${name} ${className}`} {...props}>
      {children ?? <BarIcon name={name} />}
      <span className="a11y-bar__label">{label}</span>
    </button>
  );
}

/**
 * Bar at the top of every page to adjust how the site looks. Some controls come from the WCAG techniques: text size
 * up to 200% (G178), a high contrast version (G174), text spacing (1.4.12) and stopping motion (2.3.3).
 * The last button, above the menu, folds the bar away. Until the visitor chooses, it is open, except on a phone.
 */
export default function AccessibilityBar() {
  const t = useT();
  const language = useLanguage();
  const { pathname } = useLocation();
  const [settings, setSettings] = useState(readSettings);
  const [openByDefault] = useState(() => window.matchMedia('(min-width: 701px)').matches);
  const [tooltipsOff, setTooltipsOff] = useState(false);
  const { supported, reading, start, stop } = useReadAloud(`${pathname} ${language}`); // Stops on another page or language.
  const bar = useRef(null);
  const open = settings.barOpen ?? openByDefault;

  useEffect(() => applySettings(settings), [settings]);

  // The page starts below the bar, so styles.css needs its height: one row, more rows or folded away.
  useLayoutEffect(() => {
    const passOnHeight = () =>
      document.documentElement.style.setProperty('--bar-height', `${bar.current.offsetHeight}px`);
    passOnHeight();
    const observer = new ResizeObserver(passOnHeight);
    observer.observe(bar.current);
    return () => observer.disconnect();
  }, []);

  // Escape hides a tooltip that is in the way (WCAG 1.4.13). The next button shows its tooltip again.
  useEffect(() => {
    const onKeyDown = (event) => event.key === 'Escape' && setTooltipsOff(true);
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function change(name, value) {
    if (name === 'readableFont' && value) applyHandwriting(false); // Another font chosen: the handwriting is off.
    setSettings((current) => ({ ...current, [name]: value }));
  }

  function reset() {
    stop();
    setSettings((current) => ({ ...defaults, barOpen: current.barOpen }));
  }

  const toggleButtons = (toggles) =>
    Object.entries(toggles).map(([name, label]) => (
      <BarButton
        key={name}
        name={name}
        label={label}
        aria-pressed={settings[name]}
        onClick={() => change(name, !settings[name])}
      />
    ));

  return (
    <>
      <section
        className={`a11y-bar ${open ? 'is-open' : ''} ${tooltipsOff ? 'has-no-tooltips' : ''}`}
        aria-label={t('Accessibility', 'Toegankelijkheid')}
        ref={bar}
        onPointerOver={() => setTooltipsOff(false)}
        onFocus={() => setTooltipsOff(false)}
      >
        <div className="a11y-bar__options" id="a11y-options" hidden={!open}>
          <div className="a11y-bar__group" role="group" aria-label={t('Text size', 'Tekstgrootte')}>
            {textSizes.map((size, index) => (
              <BarButton
                key={size}
                name="textSize"
                label={`${t('Text size', 'Tekstgrootte')} ${size}%`}
                aria-pressed={settings.textSize === size}
                onClick={() => change('textSize', size)}
              >
                <span className={`a11y-bar__size--${index + 1}`} aria-hidden="true">A</span>
              </BarButton>
            ))}
          </div>

          <div className="a11y-bar__group" role="group" aria-label={t('Colours', 'Kleuren')}>
            {colours.map((colour) => (
              <BarButton
                key={colour}
                name={colour}
                label={colourLabels(t)[colour]}
                aria-pressed={settings.colours === colour}
                onClick={() => change('colours', colour)}
              />
            ))}
          </div>

          <div className="a11y-bar__group" role="group" aria-label={t('Reading', 'Lezen')}>
            {toggleButtons(readingToggles(t))}
            {supported && (
              <BarButton name="readAloud" label={t('Read aloud', 'Voorlezen')} aria-pressed={reading} onClick={reading ? stop : start} />
            )}
          </div>

          <div className="a11y-bar__group" role="group" aria-label={t('Images, cursor and motion', 'Afbeeldingen, cursor en beweging')}>
            {toggleButtons(pageToggles(t))}
          </div>

          <div className="a11y-bar__group" role="group" aria-label={t('Language', 'Taal')}>
            {languages.map((code) => (
              <BarButton
                key={code}
                name="language"
                label={<span lang={code}>{languageNames[code]}</span>}
                aria-pressed={language === code}
                onClick={() => applyLanguage(code)}
              >
                <span aria-hidden="true">{code.toUpperCase()}</span>
              </BarButton>
            ))}
          </div>

          <BarButton name="reset" label={t('Reset', 'Herstellen')} onClick={reset} />
        </div>

        <BarButton
          name="toggle"
          label={t('Accessibility', 'Toegankelijkheid')}
          aria-expanded={open}
          aria-controls="a11y-options"
          onClick={() => change('barOpen', !open)}
        >
          <BarIcon name="accessibility" />
          <span className="a11y-bar__arrow" aria-hidden="true" />
        </BarButton>
      </section>

      {settings.magnifier && <Magnifier />}
    </>
  );
}
