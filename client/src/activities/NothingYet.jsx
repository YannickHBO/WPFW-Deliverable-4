import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useT } from '../language.js';

/**
 * A running page with nothing on it. For a visitor nothing is public yet, so one sentence points to the demo (also a
 * tab of the navigation right above it).
 * @param what the subject, plural: "activities", "plans"
 */
export default function NothingYet({ what: [what, wat] }) {
  const t = useT();
  const { canEdit } = useAuth();
  const demo = <Link to="/training/demo/activities">demo</Link>;
  return (
    <p className="running-empty" role="status">
      {canEdit
        ? t(`No ${what} yet.`, `Nog geen ${wat}.`)
        : t(<>My {what} aren&apos;t public yet. The {demo} shows how it works.</>,
          <>Mijn {wat} zijn nog niet openbaar. De {demo} laat zien hoe het werkt.</>)}
    </p>
  );
}
