/** On the demo's pages besides the calendar: that it is the demo, in one line. */
export default function DemoStrip() {
  return (
    <div className="demo-card demo-card--strip">
      <span className="demo-card__tag">Demo</span>
      <span className="demo-card__note">Made-up data · nothing is saved</span>
    </div>
  );
}
