import FormField from '../components/FormField.jsx';
import useFormSubmit from '../hooks/useFormSubmit.js';
import { findNicknameError } from './quizHelpers.js';

/** After a top 10 result: put a nickname on the public leaderboard. No account needed. */
export default function NicknameForm({ onSave }) {
  const { errors, message, busy, submit } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const nickname = event.currentTarget.elements.nickname.value.trim().toUpperCase();
    const error = findNicknameError(nickname);
    submit(event.currentTarget, error ? { nickname: error } : {}, () => onSave(nickname), (problem) =>
      problem.status === 429
        ? { fields: {}, text: 'Too many results this hour. Try again later.' }
        : {}
    );
  }

  return (
    <form className="form quiz-name" noValidate onSubmit={handleSubmit}>
      <FormField label="Your initials" name="nickname" maxLength={3} autoComplete="off" autoCapitalize="characters"
        spellCheck={false} hint="3 letters or digits, shown publicly." error={errors.nickname} />
      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Add to the top 10'}
        </button>
      </div>
    </form>
  );
}
