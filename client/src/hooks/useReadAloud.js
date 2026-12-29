import { useCallback, useEffect, useRef, useState } from 'react';

const textElements = 'h1, h2, h3, p, li, label, summary';
const speech = window.speechSynthesis; // Missing in a few browsers.

/** The pieces of text on the page that are visible, in reading order. Photos have their own descriptions. */
function findTexts() {
  return [...document.querySelectorAll('#content :is(' + textElements + ')')].filter(
    (element) =>
      element.checkVisibility() && !element.closest('.blog-gallery') && !element.parentElement.closest(textElements)
  );
}

/** The text without decoration such as arrows. */
function textOf(element) {
  const copy = element.cloneNode(true);
  copy.querySelectorAll('[aria-hidden="true"]').forEach((decoration) => decoration.remove());
  return copy.textContent.replace(/\s+/g, ' ').trim();
}

/** A voice on the device itself, so the text isn't sent to a speech service. Undefined: the browser chooses. */
const findVoice = (language) =>
  speech.getVoices().find((voice) => voice.localService && voice.lang.startsWith(language));

/**
 * Reads the page aloud with the browser's own voice, one piece of text at a time, and marks the piece it is reading.
 * @param page stops when this changes, e.g. the path of the page
 * @returns {{supported: boolean, reading: boolean, start: () => void, stop: () => void}}
 */
export default function useReadAloud(page) {
  const [reading, setReading] = useState(false);
  const current = useRef(null); // The element that is being read.
  const session = useRef(0); // Goes up with every start and stop, so events of an earlier session are ignored.

  const mark = (element) => {
    current.current?.removeAttribute('data-reading');
    element?.setAttribute('data-reading', '');
    element?.scrollIntoView({ block: 'nearest' });
    current.current = element;
  };

  const stop = useCallback(() => {
    session.current += 1;
    speech?.cancel();
    mark(null);
    setReading(false);
  }, []);

  function start() {
    stop();
    const thisSession = session.current;
    const elements = findTexts();

    function readNext(index) {
      if (session.current !== thisSession) return;
      const element = elements[index];
      if (!element) return stop();
      const text = element.isConnected ? textOf(element) : '';
      if (!text) return readNext(index + 1);

      // The language of this piece: an English post on a Dutch page is read with an English voice.
      const language = element.closest('[lang]')?.lang || document.documentElement.lang;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.voice = findVoice(language) ?? null;
      utterance.onend = () => readNext(index + 1);
      utterance.onerror = () => session.current === thisSession && stop();
      mark(element);
      speech.speak(utterance);
    }

    setReading(true);
    readNext(0);
  }

  useEffect(() => {
    speech?.getVoices(); // The first call makes the browser load its voices.
    window.addEventListener('pagehide', stop);
    return () => window.removeEventListener('pagehide', stop);
  }, [stop]);

  useEffect(() => stop, [page, stop]);

  return { supported: Boolean(speech), reading, start, stop };
}
