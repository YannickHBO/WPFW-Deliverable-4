import { useRef, useState } from 'react';
import imageSizes from 'virtual:image-sizes';
import { useLanguage, useT } from '../language.js';
import Picture from './Picture.jsx';

const STEP = 5; // Percent per arrow key.
const LABEL_ROOM = 15; // Percent: a side narrower than this hides its label, which would cover what little is left.

/**
 * The screenshots of a project as they are shown: an after screenshot (isAfter) goes with the one before it, as one
 * before/after slider. The API makes sure an after screenshot always has one before it.
 * @returns {{pairs: Array<[object, object]>, singles: object[]}}
 */
export function splitPairs(images) {
  const pairs = [];
  const singles = [];
  images.forEach((image) => {
    if (image.isAfter && singles.length) pairs.push([singles.pop(), image]);
    else singles.push(image);
  });
  return { pairs, singles };
}

/**
 * Two screenshots of the same screen, before and after a change, on top of each other: before on the left of the
 * divider, after on the right. Dragging anywhere on the image moves the divider; so do the arrow keys, Home and End
 * when it has the focus. It starts in the middle.
 */
export default function BeforeAfter({ before, after }) {
  const t = useT();
  const altLang = useLanguage() === 'en' ? undefined : 'en'; // The descriptions of screenshots are in English.
  const [split, setSplit] = useState(50);
  const frameRef = useRef(null);
  const dragging = useRef(false);
  const size = imageSizes[before.url];
  // From the newest value: quick key presses each count.
  const set = (change) => setSplit((current) => Math.min(100, Math.max(0, change(current))));

  function moveTo(clientX) {
    const { left, width } = frameRef.current.getBoundingClientRect();
    set(() => ((clientX - left) / width) * 100);
  }

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  }

  const handlePointerMove = (event) => dragging.current && moveTo(event.clientX);
  const stopDragging = () => {
    dragging.current = false;
  };

  function handleKeyDown(event) {
    const change = {
      ArrowLeft: (at) => at - STEP, ArrowDown: (at) => at - STEP, ArrowRight: (at) => at + STEP,
      ArrowUp: (at) => at + STEP, PageDown: (at) => at - 25, PageUp: (at) => at + 25, Home: () => 0, End: () => 100
    }[event.key];
    if (!change) return;
    event.preventDefault();
    set(change);
  }

  const shown = Math.round(split);
  return (
    <figure className="before-after">
      <div
        className="before-after__frame"
        ref={frameRef}
        style={{ '--split': `${split}%` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
      >
        <Picture className="before-after__image" src={before.url} alt={before.alt} lang={altLang} width={size?.[0]}
          height={size?.[1]} draggable={false} />
        <div className="before-after__after">
          <Picture className="before-after__image" src={after.url} alt={after.alt} lang={altLang} draggable={false} />
        </div>
        <span className={`before-after__label${split < LABEL_ROOM ? ' is-hidden' : ''}`} aria-hidden="true">
          {t('Before', 'Voor')}
        </span>
        <span aria-hidden="true"
          className={`before-after__label before-after__label--after${split > 100 - LABEL_ROOM ? ' is-hidden' : ''}`}>
          {t('After', 'Na')}
        </span>
        <div
          className="before-after__divider"
          role="slider"
          tabIndex={0}
          aria-label={t('Before and after', 'Voor en na')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={shown}
          aria-valuetext={t(`${shown}% before, ${100 - shown}% after`, `${shown}% voor, ${100 - shown}% na`)}
          onKeyDown={handleKeyDown}
        />
      </div>
    </figure>
  );
}
