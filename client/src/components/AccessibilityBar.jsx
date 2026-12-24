import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { applySettings, colours, defaults, readSettings, textSizes } from '../accessibility.js';
import { applyHandwriting } from '../handwriting.js';
import useReadAloud from '../hooks/useReadAloud.js';
import BarIcon from './BarIcon.jsx';
import Magnifier from './Magnifier.jsx';

const colourLabels = { dark: 'Dark', light: 'Light', contrast: 'High contrast' };

// The on/off settings.
const readingToggles = { readableFont: 'Readable font', textSpacing: 'Text spacing', magnifier: 'Magnifier' };
const pageToggles = { hideImages: 'Hide images', largeCursor: 'Larger cursor', noMotion: 'Stop motion' };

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
  const { pathname } = useLocation();
  const [settings, setSettings] = useState(readSettings);
  const [openByDefault] = useState(() => window.matchMedia('(min-width: 701px)').matches);
  const [tooltipsOff, setTooltipsOff] = useState(false);
  const { supported, reading, start, stop } = useReadAloud(pathname);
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
        aria-label="Accessibility"
        ref={bar}
        onPointerOver={() => setTooltipsOff(false)}
        onFocus={() => setTooltipsOff(false)}
      >
        <div className="a11y-bar__options" id="a11y-options" hidden={!open}>
          <div className="a11y-bar__group" role="group" aria-label="Text size">
            {textSizes.map((size, index) => (
              <BarButton
                key={size}
                name="textSize"
                label={`Text size ${size}%`}
                aria-pressed={settings.textSize === size}
                onClick={() => change('textSize', size)}
              >
                <span className={`a11y-bar__size--${index + 1}`} aria-hidden="true">A</span>
              </BarButton>
            ))}
          </div>

          <div className="a11y-bar__group" role="group" aria-label="Colours">
            {colours.map((colour) => (
              <BarButton
                key={colour}
                name={colour}
                label={colourLabels[colour]}
                aria-pressed={settings.colours === colour}
                onClick={() => change('colours', colour)}
              />
            ))}
          </div>

          <div className="a11y-bar__group" role="group" aria-label="Reading">
            {toggleButtons(readingToggles)}
            {supported && (
              <BarButton name="readAloud" label="Read aloud" aria-pressed={reading} onClick={reading ? stop : start} />
            )}
          </div>

          <div className="a11y-bar__group" role="group" aria-label="Images, cursor and motion">
            {toggleButtons(pageToggles)}
          </div>

          <BarButton name="reset" label="Reset" onClick={reset} />
        </div>

        <BarButton
          name="toggle"
          label="Accessibility"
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
