import { Link } from 'react-router-dom';
import { register } from '../api/auth.js';
import FormField from '../components/FormField.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useFormSubmit from '../hooks/useFormSubmit.js';
import { both, useT } from '../language.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The same rules as the API (ASP.NET Core Identity), so most mistakes show up without a request. */
function passwordError(password) {
  if (password.length < 6) return both('Use at least 6 characters.', 'Gebruik minstens 6 tekens.');
  if (!/[a-z]/.test(password)) return both('Add a lowercase letter.', 'Voeg een kleine letter toe.');
  if (!/[A-Z]/.test(password)) return both('Add a capital letter.', 'Voeg een hoofdletter toe.');
  if (!/[0-9]/.test(password)) return both('Add a digit.', 'Voeg een cijfer toe.');
  if (!/[^a-zA-Z0-9]/.test(password)) return both('Add a special character, such as ! or -.', 'Voeg een speciaal teken toe, zoals ! of -.');
  return '';
}

/** The API's messages per field. Identity uses codes as names, such as DuplicateEmail and PasswordTooShort. */
function fieldErrors(apiErrors) {
  const entries = Object.entries(apiErrors);
  const isDuplicate = entries.some(([name]) => name.startsWith('Duplicate'));
  return {
    email: isDuplicate
      ? both('There is already an account with this e-mail address.', 'Er is al een account met dit e-mailadres.')
      : entries.find(([name]) => name.includes('Email'))?.[1][0],
    password: entries.find(([name]) => name.startsWith('Password'))?.[1][0]
  };
}

export default function RegisterPage() {
  const t = useT();
  useDocumentTitle(t('Register', 'Registreren'));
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
        email: emailPattern.test(email)
          ? ''
          : both('Enter a valid e-mail address, such as name@example.com.', 'Vul een geldig e-mailadres in, zoals naam@voorbeeld.nl.'),
        password: passwordError(password),
        repeat: form.elements.repeat.value === password ? '' : both('The passwords are not the same.', 'De wachtwoorden zijn niet hetzelfde.')
      },
      async () => {
        await register({ email, password });
        goTo('/login', both('Your account has been created. You can sign in now.', 'Je account is aangemaakt. Je kunt nu inloggen.'));
      },
      (error) => ({ fields: fieldErrors(error.errors ?? {}) })
    );
  }

  return (
    <main className="page-content form-page">
      <h1>{t('Register', 'Registreren')}</h1>
      <p>
        {t(
          'With an account you are a guest: you can read everything, just like without one.',
          'Met een account ben je gast: je kunt alles lezen, net als zonder account.'
        )}
      </p>
      <form className="form" noValidate onSubmit={handleSubmit}>
        <FormField label={t('E-mail address', 'E-mailadres')} name="email" type="email" autoComplete="username" maxLength={256}
          error={errors.email} />
        <FormField label={t('Password', 'Wachtwoord')} name="password" type="password" autoComplete="new-password" maxLength={128}
          hint={t(
            'At least 6 characters, with a capital letter, a lowercase letter, a digit and a special character.',
            'Minstens 6 tekens, met een hoofdletter, een kleine letter, een cijfer en een speciaal teken.'
          )}
          error={errors.password} />
        <FormField label={t('Repeat password', 'Herhaal het wachtwoord')} name="repeat" type="password" autoComplete="new-password"
          error={errors.repeat} />
        <button className="button" type="submit" disabled={busy}>
          {busy ? t('Creating account...', 'Account aanmaken...') : t('Register', 'Registreren')}
        </button>
        <p className="form-message is-error" role="alert">{message}</p>
        <p>
          {t('Already have an account?', 'Heb je al een account?')}{' '}
          <Link to="/login" className="text-link">{t('Sign in', 'Inloggen')}</Link>
        </p>
      </form>
    </main>
  );
}
