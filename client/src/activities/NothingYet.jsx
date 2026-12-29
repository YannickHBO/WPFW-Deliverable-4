import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useT } from '../language.js';

/**
 * A running page with nothing on it. For a visitor nothing is public yet, so one sentence points to the demo (also a
 * tab of the navigation right above it).
 * @param what the subject, plural: "activities", "plans"
 * @param mine the start of the visitor's sentence, when it isn't "My {what} aren't"
 */
export default function NothingYet({ what: [what, wat], mine = [`My ${what} aren't`, `Mijn ${wat} zijn`] }) {
  const t = useT();
  const { canEdit } = useAuth();
  const demo = <Link to="/training/demo/activities">demo</Link>;
  return (
    <p className="running-empty" role="status">
      {canEdit
        ? t(`No ${what} yet.`, `Nog geen ${wat}.`)
        : t(<>{mine[0]} public yet. The {demo} shows how it works.</>,
          <>{mine[1]} nog niet openbaar. De {demo} laat zien hoe het werkt.</>)}
    </p>
  );
}
