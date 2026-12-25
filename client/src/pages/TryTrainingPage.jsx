import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

/**
 * "Try it" on the running project: an Editor or Admin goes to the real training calendar, anyone else (a guest, or
 * not signed in) to the demo with made-up data. Only a signpost: the API checks the role itself.
 */
export default function TryTrainingPage() {
  const { user, canEdit } = useAuth();
  if (user === undefined) return <p role="status">Checking your account...</p>;
  return <Navigate to={canEdit ? '/training' : '/training/demo/activities'} replace />;
}
