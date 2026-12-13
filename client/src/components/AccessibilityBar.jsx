import { useEffect, useState } from 'react';
import { applySettings, readSettings, textSizes } from '../accessibility.js';
import Magnifier from './Magnifier.jsx';

// The on/off buttons. `icon` is decoration: on small screens the label is hidden visually, but it stays the
// button's name for screen readers and as a tooltip. \uFE0E asks for the plain instead of the emoji version.
const toggles = [
  { name: 'magnifier', label: 'Magnifier', icon: '🔍\uFE0E' },
  { name: 'readableFont', label: 'Readable font', icon: 'Aa' },
  { name: 'textSpacing', label: 'Text spacing', icon: '↕' },
  { name: 'highContrast', label: 'High contrast', icon: '◐' },
  { name: 'noMotion', label: 'Stop motion', icon: '■' },
  { name: 'lightMode', label: 'Light mode', icon: '☀\uFE0E' }
];

/**
 * Bar at the top of every page to adjust how the site looks. The controls come from the WCAG techniques:
 * text size up to 200% (G178), a high contrast version (G174), text spacing (1.4.12) and stopping motion (2.3.3).
 */
export default function AccessibilityBar() {
  const [settings, setSettings] = useState(readSettings);

  useEffect(() => applySettings(settings), [settings]);

  const change = (name, value) => setSettings((current) => ({ ...current, [name]: value }));

  return (
    <>
      <section className="a11y-bar" aria-label="Accessibility options">
        <div className="a11y-bar__group" role="group" aria-label="Text size">
          {textSizes.map((size, index) => (
            <button
              key={size}
              type="button"
              className={`a11y-bar__button a11y-bar__size--${index + 1}`}
              aria-label={`Text size ${size}%`}
              aria-pressed={settings.textSize === size}
              title={`Text size ${size}%`}
              onClick={() => change('textSize', size)}
            >
              A
            </button>
          ))}
        </div>

        {toggles.map(({ name, label, icon }) => (
          <button
            key={name}
            type="button"
            className="a11y-bar__button"
            aria-pressed={settings[name]}
            title={label}
            onClick={() => change(name, !settings[name])}
          >
            <span className="a11y-bar__icon" aria-hidden="true">{icon}</span>
            <span className="a11y-bar__label">{label}</span>
          </button>
        ))}
      </section>

      {settings.magnifier && <Magnifier />}
    </>
  );
}
