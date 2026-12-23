/**
 * The rules and the keys, above the leaderboard: closed it is one line, so a full top 10 can't push it out of view. The keyboard line has an id:
 * the map refers to it (aria-describedby), also while this panel is closed.
 */
export default function HowToPlay({ keysId }) {
  return (
    <details className="quiz-help">
      <summary>How to play</summary>
      <ul className="quiz-help__body">
        <li>Click the state that is named above the map. You get one try per state.</li>
        <li>Small states in the north-east also have a box on the right.</li>
        <li id={keysId}>Keyboard: Tab to the map, arrow keys to move, Enter to choose.</li>
        <li>A top 10 result goes on the board under 3 initials.</li>
      </ul>
    </details>
  );
}
