import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import FormField from '../components/FormField.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const { user, login } = useAuth();
  const goTo = useGoWithNotice();
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const credentials = { email: form.email.value.trim(), password: form.password.value };

    const nextErrors = {
      email: credentials.email ? '' : 'Enter your e-mail address.',
      password: credentials.password ? '' : 'Enter your password.'
    };
    setErrors(nextErrors);
    setMessage('');
    const firstInvalid = Object.keys(nextErrors).find((name) => nextErrors[name]);
    if (firstInvalid) return form.elements[firstInvalid].focus();

    setBusy(true);
    try {
      await login(credentials);
      goTo('/', `You are signed in as ${credentials.email}.`);
    } catch (error) {
      setMessage(
        error.status === 401
          ? 'This e-mail address and password do not match. After 3 wrong passwords an account is locked for 5 minutes.'
          : error.message
      );
      setBusy(false);
    }
  }

  return (
    <main className="page-content form-page">
      <h1>Sign in</h1>
      {user ? (
        <p>You are already signed in as {user.email}.</p>
      ) : (
        <form className="form" noValidate onSubmit={handleSubmit}>
          <FormField label="E-mail address" name="email" type="email" autoComplete="username" error={errors.email} />
          <FormField label="Password" name="password" type="password" autoComplete="current-password"
            error={errors.password} />
          <button className="button" type="submit" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
          <p className="form-message is-error" role="alert">{message}</p>
          <p>
            No account yet? <Link to="/register" className="text-link">Register</Link>
          </p>
        </form>
      )}
    </main>
  );
}
