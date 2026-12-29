import { translate as t } from '../language.js';

/**
 * The map of the quiz, for any region. Without a name anywhere (no <title>, no label): that would give the answer
 * away. Answered states or countries differ in more than the hue: correct is a clearly lighter (dark mode) or darker
 * (light mode) green, missed has stripes. Very small ones also get a circle in the sea, with a line to them: easier
 * to hit. The circles have no names either.
 * @param map a loaded map file, with byCode (indexMap in quizHelpers.js)
 * @param label what the map is called for screen readers, such as "Map of Europe"
 * @param resolved per answered code: 'correct' or 'missed'
 * @param cursor the code the keyboard is on (shown only while the map has keyboard focus)
 * @param wrongPick the code that was clicked last when it was the wrong one: gets a red outline
 * @param onPick (code) => void
 */
export default function QuizMap({ map, label, mapRef, resolved, cursor, wrongPick, playing, onPick, onKeyDown, describedBy }) {
  const { areas, byCode, circleRadius, context, lines, viewBox } = map;
  const areaClass = (code) => `quiz-map__area${resolved[code] ? ` is-${resolved[code]}` : ''}`;

  function handleClick(event) {
    const code = event.target.closest('[data-code]')?.dataset.code;
    if (code) onPick(code);
  }

  /** An outline on top of everything else, for the keyboard cursor and a wrong pick. */
  const outline = (code, className) =>
    code && (
      <g className={className}>
        <path d={byCode[code].d} />
        {byCode[code].circle && <circle cx={byCode[code].circle[0]} cy={byCode[code].circle[1]} r={circleRadius} />}
      </g>
    );

  return (
    <svg
      ref={mapRef}
      className={`quiz-map${playing ? ' is-playing' : ''}`}
      data-crystal="quiz-map"
      viewBox={viewBox}
      role="application"
      aria-roledescription={t('map', 'kaart')}
      aria-label={label}
      aria-describedby={describedBy}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={onKeyDown}
    >
      <defs>
        <pattern id="quiz-map-stripes" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect className="quiz-map__stripes-back" width="7" height="7" />
          <path className="quiz-map__stripes-line" d="M0 0 V7" />
        </pattern>
        {/* Land outside the game, in high contrast: dots, so it looks like neither open nor answered land. */}
        <pattern id="quiz-map-dots" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect className="quiz-map__dots-back" width="6" height="6" />
          <circle className="quiz-map__dots-dot" cx="3" cy="3" r="0.9" />
        </pattern>
      </defs>

      {areas.map((area) => (
        <path key={area.code} d={area.d} data-code={area.code} className={areaClass(area.code)} />
      ))}
      {/* Not part of the game, but drawn: Washington D.C., or the land around Europe or Africa. */}
      <path className="quiz-map__context" d={context} />
      {lines && <path className="quiz-map__lines" d={lines} />}

      {areas.filter((area) => area.circle).map(({ code, centre, circle }) => (
        <g key={code}>
          <line className="quiz-map__leader" x1={centre[0]} y1={centre[1]} x2={circle[0]} y2={circle[1]} />
          <circle data-code={code} className={areaClass(code)} cx={circle[0]} cy={circle[1]} r={circleRadius} />
        </g>
      ))}

      {outline(wrongPick, 'quiz-map__wrong')}
      {outline(cursor, 'quiz-map__cursor')}
    </svg>
  );
}
