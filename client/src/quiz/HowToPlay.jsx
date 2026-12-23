/**
 * The rules and the keys, at the top of the quiz. Closed it is one line, so it hardly pushes the map down. The keyboard line has an id:
 * the map refers to it (aria-describedby), also while this panel is closed.
 */
export default function HowToPlay({ keysId }) {
  return (
    <details className="quiz-help">
      <summary>How to play</summary>
      <ul className="quiz-help__body">
        <li>Click the named state. One try per state.</li>
        <li>Small north-eastern states also have a box on the right.</li>
        <li id={keysId}>Keyboard: Tab to the map, arrow keys to move, Enter to choose.</li>
        <li>A top 10 result gets your 3 initials.</li>
      </ul>
    </details>
  );
}
