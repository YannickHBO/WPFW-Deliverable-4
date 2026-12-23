// Drawn in a square of 24 by 24. Only <path>, because high contrast mode (styles.css) leaves those alone.
const icons = {
  // A person with the arms spread in a circle, the universal sign for accessibility.
  accessibility:
    'M12 1.5 A10.5 10.5 0 1 0 12 22.5 A10.5 10.5 0 1 0 12 1.5 M12 6.2 V6.3 M6.8 9.4 L12 10.3 L17.2 9.4 M12 10.3 V13.6 L9.4 18.4 M12 13.6 L14.6 18.4',
  dark: 'M20 14.5 A8.5 8.5 0 1 1 9.5 4 A7 7 0 0 0 20 14.5 Z',
  light:
    'M12 8 A4 4 0 1 0 12 16 A4 4 0 1 0 12 8 M12 2 V4.5 M12 19.5 V22 M2 12 H4.5 M19.5 12 H22 M5 5 L6.7 6.7 M17.3 17.3 L19 19 M5 19 L6.7 17.3 M17.3 6.7 L19 5',
  contrast: 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 3 V21 M12 7 H19 M12 11 H21 M12 15 H20',
  readableFont: 'M2.5 18.5 L8 5 L13.5 18.5 M4.6 14 H11.4 M21 10 V18.5 M21 14.2 A3 4.2 0 1 0 21 14.4',
  textSpacing: 'M4 4 V20 M20 4 V20 M8 12 H16 M10.5 9.5 L8 12 L10.5 14.5 M13.5 9.5 L16 12 L13.5 14.5',
  magnifier: 'M10.5 4 A6.5 6.5 0 1 0 10.5 17 A6.5 6.5 0 1 0 10.5 4 M15.3 15.3 L21 21 M7.5 10.5 H13.5 M10.5 7.5 V13.5',
  noMotion: 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M9.5 8.5 V15.5 M14.5 8.5 V15.5',
  readAloud: 'M4 9.5 V14.5 H7.5 L12.5 18.5 V5.5 L7.5 9.5 Z M16 9 A4 4 0 0 1 16 15 M18.5 6.5 A8 8 0 0 1 18.5 17.5',
  hideImages: 'M4 5 H20 V19 H4 Z M4 16 L9 11 L13 15 L15.5 12.5 L20 17 M3 21.5 L21 2.5',
  largeCursor: 'M6 3 L18.5 13.5 H12.8 L16 20 L13.2 21.3 L10.2 14.8 L6 18.5 Z',
  reset: 'M4.5 5 V10 H9.5 M4.8 10 A8 8 0 1 1 4.5 14.5',
  // For the quiz: the clock and the sound as they are now, with a slash through them when off.
  clock: 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 7 V12 H16.5',
  noClock: 'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 7 V12 H16.5 M3 3 L21 21',
  sound: 'M4 9.5 V14.5 H7.5 L12.5 18.5 V5.5 L7.5 9.5 Z M16 9 A4 4 0 0 1 16 15 M18.5 6.5 A8 8 0 0 1 18.5 17.5',
  noSound: 'M4 9.5 V14.5 H7.5 L12.5 18.5 V5.5 L7.5 9.5 Z M16 9 A4 4 0 0 1 16 15 M3 3 L21 21',
  pause: 'M6.5 5 H9.5 V19 H6.5 Z M14.5 5 H17.5 V19 H14.5 Z',
  play: 'M7 4.5 L19 12 L7 19.5 Z'
};

/** A decorative icon: the button around it has the name for screen readers. */
export default function BarIcon({ name, className = 'a11y-bar__icon' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={icons[name]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
