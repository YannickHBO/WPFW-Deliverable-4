import { Link } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

export default function NotFoundPage() {
  const t = useT();
  useDocumentTitle(t('Page not found', 'Pagina niet gevonden'));

  return (
    <main className="page-content">
      <h1>{t('Page not found', 'Pagina niet gevonden')}</h1>
      <p>
        {t('This page does not exist.', 'Deze pagina bestaat niet.')}{' '}
        <Link to="/" style={{ textDecoration: 'underline' }}>{t('Go back home', 'Terug naar de homepage')}</Link>.
      </p>
    </main>
  );
}
