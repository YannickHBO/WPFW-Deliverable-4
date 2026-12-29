import { translate as t } from '../language.js';

/** The kinds of events, in the order the forms and the key name them. */
export const eventKinds = ['holiday', 'injury', 'illness', 'other'];

const names = {
  holiday: ['Holiday', 'Vakantie'],
  injury: ['Injury', 'Blessure'],
  illness: ['Illness', 'Ziekte'],
  other: ['Other', 'Anders']
};
export const eventName = (kind) => (names[kind] ? t(...names[kind]) : kind);

/** The kinds of injury, in the order the form names them (TrainingEventRules.InjuryTypes in the API). */
export const injuryTypes = ['muscle', 'tendon', 'overuse', 'sprain', 'bone'];

const injuryNames = {
  muscle: ['Muscle injury', 'Spierblessure'],
  tendon: ['Tendon injury', 'Peesblessure'],
  overuse: ['Overuse injury', 'Overbelasting'],
  sprain: ['Sprain', 'Verstuiking'],
  bone: ['Bone stress injury', 'Botstressletsel']
};
export const injuryName = (type) => (injuryNames[type] ? t(...injuryNames[type]) : type);

/** What an event is called in a list: the kind of injury when I gave one, otherwise its kind. */
export const eventTitle = (event) => (event.kind === 'injury' && event.injuryType
  ? injuryName(event.injuryType) : eventName(event.kind));

/** The events that cover this date ("2026-05-12"); ISO dates compare as text. */
export const eventsOn = (events, date) => events.filter((event) => event.from <= date && date <= event.to);

/** A day with a note of my own: a page with two lines, in the same style as the events. Decorative too. */
export function NoteIcon() {
  return (
    <svg className="event-icon" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="M2.5 1.2h7v9.6h-7zM4.3 4.2h3.4M4.3 6.6h3.4" />
    </svg>
  );
}

/**
 * An event's kind as a line icon in the text colour: like the grade marks, it can't clash with the days' colours.
 * Decorative: the name is always written out next to it, or in hidden text.
 */
export function EventIcon({ kind }) {
  return (
    <svg className="event-icon" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      {kind === 'holiday' && (
        <>
          <circle cx="6" cy="6" r="2.2" />
          <path d="M6 .8v1.6M6 9.6v1.6M.8 6h1.6M9.6 6h1.6M2.3 2.3l1.1 1.1M8.6 8.6l1.1 1.1M2.3 9.7l1.1-1.1M8.6 3.4l1.1-1.1" />
        </>
      )}
      {kind === 'injury' && <path className="event-icon__bold" d="M6 1.5v9M1.5 6h9" />}
      {kind === 'illness' && (
        <>
          <path d="M4.8 7.2V2.4a1.2 1.2 0 0 1 2.4 0v4.8" />
          <circle cx="6" cy="8.8" r="2" />
        </>
      )}
      {kind === 'other' && <path d="M2.8 11V1.2M2.8 1.8h6.4L7.6 4l1.6 2.2H2.8" />}
    </svg>
  );
}
