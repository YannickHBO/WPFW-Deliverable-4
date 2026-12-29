import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useT } from '../language.js';

/**
 * A running page with nothing on it: for a visitor nothing is published yet, so the demo is the way to see it work.
 * @param what the subject, plural: "activities", "plans"
 */
export default function NothingYet({ what: [what, wat] }) {
  const t = useT();
  const { canEdit } = useAuth();
  return (
    <div className="running-empty" role="status">
      <p>{canEdit ? t(`No ${what} yet.`, `Nog geen ${wat}.`) : t(`No ${what} published yet.`, `Nog geen ${wat} gepubliceerd.`)}</p>
      {!canEdit && <Link to="/training/demo/activities" className="button button--secondary">{t('Try it', 'Probeer het')}</Link>}
    </div>
  );
}
