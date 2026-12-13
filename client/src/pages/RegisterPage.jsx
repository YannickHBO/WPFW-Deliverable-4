import { Link } from 'react-router-dom';
import { register } from '../api/auth.js';
import FormField from '../components/FormField.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useFormSubmit from '../hooks/useFormSubmit.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The same rules as the API (ASP.NET Core Identity), so most mistakes show up without a request. */
function passwordError(password) {
  if (password.length < 6) return 'Use at least 6 characters.';
  if (!/[a-z]/.test(password)) return 'Add a lowercase letter.';
  if (!/[A-Z]/.test(password)) return 'Add a capital letter.';
  if (!/[0-9]/.test(password)) return 'Add a digit.';
  if (!/[^a-zA-Z0-9]/.test(password)) return 'Add a special character, such as ! or -.';
  return '';
}

/** The API's messages per field. Identity uses codes as names, such as DuplicateEmail and PasswordTooShort. */
function fieldErrors(apiErrors) {
  const entries = Object.entries(apiErrors);
  const isDuplicate = entries.some(([name]) => name.startsWith('Duplicate'));
  return {
    email: isDuplicate
      ? 'There is already an account with this e-mail address.'
      : entries.find(([name]) => name.includes('Email'))?.[1][0],
    password: entries.find(([name]) => name.startsWith('Password'))?.[1][0]
  };
}

export default function RegisterPage() {
  useDocumentTitle('Register');
  const goTo = useGoWithNotice();
  const { errors, message, busy, submit } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    submit(
      form,
      {
        email: emailPattern.test(email) ? '' : 'Enter a valid e-mail address, such as name@example.com.',
        password: passwordError(password),
        repeat: form.elements.repeat.value === password ? '' : 'The passwords are not the same.'
      },
      async () => {
        await register({ email, password });
        goTo('/login', 'Your account has been created. You can sign in now.');
      },
      (error) => ({ fields: fieldErrors(error.errors ?? {}) })
    );
  }

  return (
    <main className="page-content form-page">
      <h1>Register</h1>
      <p>With an account you are a guest: you can read everything, just like without one.</p>
      <form className="form" noValidate onSubmit={handleSubmit}>
        <FormField label="E-mail address" name="email" type="email" autoComplete="username" maxLength={256}
          error={errors.email} />
        <FormField label="Password" name="password" type="password" autoComplete="new-password" maxLength={128}
          hint="At least 6 characters, with a capital letter, a lowercase letter, a digit and a special character."
          error={errors.password} />
        <FormField label="Repeat password" name="repeat" type="password" autoComplete="new-password"
          error={errors.repeat} />
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Creating account...' : 'Register'}
        </button>
        <p className="form-message is-error" role="alert">{message}</p>
        <p>
          Already have an account? <Link to="/login" className="text-link">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
