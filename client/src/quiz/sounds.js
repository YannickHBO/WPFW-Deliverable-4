// The sounds of the quiz, made by the browser itself (Web Audio): no sound files to download.

let context = null;
let output = null;
// Phones and tablets (a finger as the main pointer) get louder and higher sounds: their small speakers barely play
// low notes and make soft sounds hard to hear. With a mouse or touchpad the original, softer sounds stay.
let phone = false;

/**
 * Call this in a click handler, such as Start: browsers only allow sound after the visitor has done something on
 * the page. Without Web Audio the quiz simply stays silent.
 */
export function unlockSound() {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;
  if (!context) {
    context = new AudioContext();
    phone = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    output = context.destination;
    if (phone) {
      // Keeps two overlapping loud notes from distorting.
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 6;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.1;
      compressor.connect(context.destination);
      output = compressor;
    }
  }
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

  oscillator.connect(gain).connect(output);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** Correct: two rising notes, bright and short. */
export function playCorrect() {
  const volume = phone ? 0.7 : 0.2;
  note(660, 0, 0.12, 'sine', volume);
  note(990, 0.09, 0.2, 'sine', volume);
}

/** Wrong: two low, falling notes with a rougher sound. On a phone a fifth higher, so its speaker can play them. */
export function playWrong() {
  const [first, second, volume] = phone ? [330, 247, 0.8] : [220, 165, 0.25];
  note(first, 0, 0.16, 'triangle', volume);
  note(second, 0.12, 0.26, 'triangle', volume);
}
