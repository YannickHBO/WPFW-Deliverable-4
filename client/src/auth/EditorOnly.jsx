import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ApiError } from '../api/client.js';
import { useT } from '../language.js';
import { useAuth } from './AuthContext.jsx';

/**
 * Shows a form only to an Editor or Admin, and explains to others why they don't see it. This is for clarity, not
 * for security: the API checks the role itself.
 */
export default function EditorOnly({ children }) {
  const t = useT();
  const { user, canEdit } = useAuth();
  const { pathname } = useLocation();

  // Once the form is open it stays open. If the session ends while typing, the text is not lost.
  const [isOpen, setIsOpen] = useState(canEdit);
  useEffect(() => {
    if (canEdit) setIsOpen(true);
  }, [canEdit]);

  if (canEdit || isOpen) return children;
  if (user === undefined) return <p role="status">{t('Checking your account...', 'Je account controleren...')}</p>;

  if (user === null) {
    return (
      <p role="alert">
        {new ApiError(401).message}{' '}
        <Link to="/login" state={{ from: pathname }} className="text-link">{t('Sign in', 'Inloggen')}</Link>
      </p>
    );
  }
  return <p role="alert">{new ApiError(403).message}</p>;
}
