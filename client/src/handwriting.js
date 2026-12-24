import { useSyncExternalStore } from 'react';

// "Try it" on the Hanepoten project: the whole site in my handwriting. Only for this visit (sessionStorage), so
// nobody stays stuck in it. Once tried, a small button on every page switches it on and off (HandwritingToggle).
// The font is loaded only once it is switched on (see "Hanepoten" in styles.css).
export const handwritingTryItUrl = '/try/hanepoten';
const storageKey = 'vulpen-handwriting'; // 'on' or 'off'; missing = not tried in this visit
const listeners = new Set();
let tried = false;

function show(on) {
  document.documentElement.classList.toggle('font-hanepoten', on);
  listeners.forEach((listener) => listener());
}

/** At the start of a visit, or after a reload: as the visitor left it. */
export function restoreHandwriting() {
  let stored = null;
  try {
    stored = sessionStorage.getItem(storageKey);
  } catch {
    // Storage blocked: start without it.
  }
  tried = stored === 'on' || stored === 'off';
  show(stored === 'on');
}

export function applyHandwriting(on) {
  if (!on && !tried) return; // Never switched on: nothing to switch off, and no button to show.
  tried = true;
  try {
    sessionStorage.setItem(storageKey, on ? 'on' : 'off');
  } catch {
    // Storage blocked: the choice still applies until the page is reloaded.
  }
  show(on);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const isOn = () => document.documentElement.classList.contains('font-hanepoten');
const isTried = () => tried;

/** Whether the site is in handwriting now; re-renders when it is switched. */
export function useHandwriting() {
  return useSyncExternalStore(subscribe, isOn);
}

/** Whether the visitor has switched it on during this visit, so the button on every page is shown. */
export function useHandwritingTried() {
  return useSyncExternalStore(subscribe, isTried);
}
