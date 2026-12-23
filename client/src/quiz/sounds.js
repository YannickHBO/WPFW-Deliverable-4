// The sounds of the quiz, made by the browser itself (Web Audio): no sound files to download.

let context = null;

/**
 * Call this in a click handler, such as Start: browsers only allow sound after the visitor has done something on
 * the page. Without Web Audio the quiz simply stays silent.
 */
export function unlockSound() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  context ??= new AudioContext();
  if (context.state === 'suspended') context.resume();
}

/** One short note that fades in and out quickly, so it doesn't click. */
function note(frequency, startAfter, duration, type, volume) {
  if (!context) return;
  const start = context.currentTime + startAfter;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** Correct: two rising notes, bright and short. */
export function playCorrect() {
  note(660, 0, 0.12, 'sine', 0.2);
  note(990, 0.09, 0.2, 'sine', 0.2);
}

/** Wrong: two low, falling notes with a rougher sound. */
export function playWrong() {
  note(220, 0, 0.16, 'triangle', 0.25);
  note(165, 0.12, 0.26, 'triangle', 0.25);
}
