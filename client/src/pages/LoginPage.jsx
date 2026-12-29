import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import FormField from '../components/FormField.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useFormSubmit from '../hooks/useFormSubmit.js';
import { both, useT } from '../language.js';

export default function LoginPage() {
  const t = useT();
  useDocumentTitle(t('Sign in', 'Inloggen'));
  const { user, login } = useAuth();
  const { errors, message, busy, submit } = useFormSubmit();
  const goTo = useGoWithNotice();
  const { state } = useLocation(); // state.from: the page that asked to sign in first

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const credentials = { email: form.elements.email.value.trim(), password: form.elements.password.value };

    submit(
      form,
      {
        email: credentials.email ? '' : both('Enter your e-mail address.', 'Vul je e-mailadres in.'),
        password: credentials.password ? '' : both('Enter your password.', 'Vul je wachtwoord in.')
      },
      async () => {
        await login(credentials);
        goTo(state?.from ?? '/', both(`You are signed in as ${credentials.email}.`, `Je bent ingelogd als ${credentials.email}.`));
      },
      (error) =>
        error.status === 401
          ? {
            text: both(
              'This e-mail address and password do not match. After 3 wrong passwords an account is locked for 5 minutes.',
              'Dit e-mailadres en wachtwoord horen niet bij elkaar. Na 3 verkeerde wachtwoorden gaat een account 5 minuten op slot.'
            )
          }
          : {}
    );
  }

  return (
    <main className="page-content form-page">
      <h1>{t('Sign in', 'Inloggen')}</h1>
      {user ? (
        <p>{t(`You are already signed in as ${user.email}.`, `Je bent al ingelogd als ${user.email}.`)}</p>
      ) : (
        <form className="form" noValidate onSubmit={handleSubmit}>
          <FormField label={t('E-mail address', 'E-mailadres')} name="email" type="email" autoComplete="username"
            error={errors.email} />
          <FormField label={t('Password', 'Wachtwoord')} name="password" type="password" autoComplete="current-password"
            error={errors.password} />
          <button className="button" type="submit" disabled={busy}>
            {busy ? t('Signing in...', 'Inloggen...') : t('Sign in', 'Inloggen')}
          </button>
          <p className="form-message is-error" role="alert">{message}</p>
          <p>
            {t('No account yet?', 'Nog geen account?')}{' '}
            <Link to="/register" className="text-link">{t('Register', 'Registreren')}</Link>
          </p>
        </form>
      )}
    </main>
  );
}
