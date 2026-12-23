import { stateByCode } from './quizHelpers.js';
import { districtOfColumbia, insetLines, states, viewBox } from './usStatesMap.js';

// The small states in the north-east also get a box in the ocean, with a line to the state: easier to hit. The boxes
// have no names, or the quiz would give the answer away. y = the top of each box.
const smallStates = [
  ['VT', 120], ['NH', 147], ['MA', 174], ['RI', 201], ['CT', 228], ['NJ', 255], ['DE', 282], ['MD', 309]
];
const box = { x: 910, width: 36, height: 24 };
const boxByCode = Object.fromEntries(smallStates.map(([code, y]) => [code, y]));

/** Where the check mark of a correct state goes: in its box when it has one, otherwise in the middle of the state. */
function markPosition(code) {
  const y = boxByCode[code];
  return y === undefined ? stateByCode[code].centre : [box.x + box.width / 2, y + box.height / 2];
}

/**
 * The map of the quiz. Without a state's name anywhere (no <title>, no label): that would give the answer away.
 * Answered states can be told apart without colour: a check mark for correct, stripes for missed.
 * @param resolved per answered state code: 'correct' or 'missed'
 * @param cursor the state the keyboard is on (shown only while the map has keyboard focus)
 * @param wrongPick the state that was clicked last when it was the wrong one: gets a red outline
 * @param onPick (code) => void
 */
export default function UsMap({ mapRef, resolved, cursor, wrongPick, playing, onPick, onKeyDown, describedBy }) {
  const stateClass = (code) => `us-map__state${resolved[code] ? ` is-${resolved[code]}` : ''}`;

  function handleClick(event) {
    const code = event.target.closest('[data-code]')?.dataset.code;
    if (code) onPick(code);
  }

  /** An outline on top of everything else, for the keyboard cursor and a wrong pick. */
  const outline = (code, className) =>
    code && (
      <g className={className}>
        <path d={stateByCode[code].d} />
        {boxByCode[code] !== undefined && (
          <rect x={box.x} y={boxByCode[code]} width={box.width} height={box.height} rx="3" />
        )}
      </g>
    );

  return (
    <svg
      ref={mapRef}
      className={`us-map${playing ? ' is-playing' : ''}`}
      viewBox={viewBox}
      role="application"
      aria-roledescription="map"
      aria-label="Map of the United States"
      aria-describedby={describedBy}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={onKeyDown}
    >
      <defs>
        <pattern id="us-map-stripes" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect className="us-map__stripes-back" width="7" height="7" />
          <path className="us-map__stripes-line" d="M0 0 V7" />
        </pattern>
      </defs>

      {states.map((state) => (
        <path key={state.code} d={state.d} data-code={state.code} className={stateClass(state.code)} />
      ))}
      {/* Washington D.C. is not a state: drawn, but not part of the game. */}
      <path className="us-map__dc" d={districtOfColumbia} />
      <path className="us-map__insets" d={insetLines} />

      {smallStates.map(([code, y]) => (
        <g key={code}>
          <line
            className="us-map__leader"
            x1={stateByCode[code].centre[0]}
            y1={stateByCode[code].centre[1]}
            x2={box.x}
            y2={y + box.height / 2}
          />
          <rect data-code={code} className={stateClass(code)} x={box.x} y={y} width={box.width} height={box.height} rx="3" />
        </g>
      ))}

      {Object.entries(resolved)
        .filter(([, result]) => result === 'correct')
        .map(([code]) => {
          const [x, y] = markPosition(code);
          return <path key={code} className="us-map__check" d={`M${x - 5} ${y} l3.5 4 l7 -8`} />;
        })}

      {outline(wrongPick, 'us-map__wrong')}
      {outline(cursor, 'us-map__cursor')}
    </svg>
  );
}
