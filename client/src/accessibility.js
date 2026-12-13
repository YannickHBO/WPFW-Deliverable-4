// The choices a visitor makes in the accessibility bar. They are kept in localStorage: display preferences
// only, never anything about an account.
const storageKey = 'wpfw-accessibility';

export const textSizes = [100, 150, 200];

const defaults = {
  textSize: 100,
  magnifier: false,
  readableFont: false,
  highContrast: false,
  textSpacing: false,
  noMotion: false,
  lightMode: false // Dark is the default.
};

export function readSettings() {
  try {
    const settings = { ...defaults, ...JSON.parse(localStorage.getItem(storageKey)) };
    return textSizes.includes(settings.textSize) ? settings : { ...settings, textSize: defaults.textSize };
  } catch {
    return defaults; // Storage blocked or unreadable: the site works, only without remembering choices.
  }
}

/** Puts the choices on the page as classes (see "Accessibility bar" in styles.css) and remembers them. */
export function applySettings(settings) {
  const root = document.documentElement;
  root.style.fontSize = `${settings.textSize}%`; // All text sizes are in rem, so they grow along.
  root.classList.toggle('a11y-magnifier', settings.magnifier);
  root.classList.toggle('a11y-readable-font', settings.readableFont);
  root.classList.toggle('a11y-high-contrast', settings.highContrast);
  root.classList.toggle('a11y-text-spacing', settings.textSpacing);
  root.classList.toggle('a11y-no-motion', settings.noMotion);
  document.body.classList.toggle('theme-dark', !settings.lightMode);

  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    // The choices still apply until the page is closed.
  }
}
