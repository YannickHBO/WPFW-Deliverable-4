import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

/**
 * A running page with nothing on it: for a visitor nothing is published yet, so the demo is the way to see it work.
 * @param what the subject, plural: "activities", "plans"
 */
export default function NothingYet({ what }) {
  const { canEdit } = useAuth();
  return (
    <div className="running-empty" role="status">
      <p>{canEdit ? `No ${what} yet.` : `No ${what} published yet.`}</p>
      {!canEdit && <Link to="/training/demo/activities" className="button button--secondary">Try it</Link>}
    </div>
  );
}
