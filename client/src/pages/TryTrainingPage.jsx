import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useT } from '../language.js';

/**
 * "Try it" on the running project: an Editor or Admin goes to the real training calendar, anyone else (a guest, or
 * not signed in) to the demo with made-up data. Only a signpost: the API checks the role itself.
 */
export default function TryTrainingPage() {
  const t = useT();
  const { user, canEdit } = useAuth();
  if (user === undefined) return <p role="status">{t('Checking your account...', 'Je account controleren...')}</p>;
  return <Navigate to={canEdit ? '/training' : '/training/demo/activities'} replace />;
}
