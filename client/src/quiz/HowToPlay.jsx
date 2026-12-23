/**
 * The rules and the keys, at the top of the quiz. Closed it is one line, so it hardly pushes the map down. The keyboard line has an id:
 * the map refers to it (aria-describedby), also while this panel is closed.
 * @param region the map being played (quiz/regions.js)
 */
export default function HowToPlay({ region, keysId }) {
  return (
    <details className="quiz-help">
      <summary>How to play</summary>
      <ul className="quiz-help__body">
        <li>Click the named {region.unit}. One try per {region.unit}.</li>
        <li>{region.circleHint}</li>
        <li id={keysId}>Keyboard: Tab to the map, arrow keys to move, Enter to choose.</li>
        <li>A top 10 result gets your 3 initials.</li>
      </ul>
    </details>
  );
}
