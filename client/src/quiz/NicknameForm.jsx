import FormField from '../components/FormField.jsx';
import useFormSubmit from '../hooks/useFormSubmit.js';
import { findNicknameError } from './quizHelpers.js';

/** After a top 10 result: put a nickname on the public leaderboard. No account needed. */
export default function NicknameForm({ onSave }) {
  const { errors, message, busy, submit } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const nickname = event.currentTarget.elements.nickname.value.trim();
    const error = findNicknameError(nickname);
    submit(event.currentTarget, error ? { nickname: error } : {}, () => onSave(nickname), (problem) =>
      problem.status === 409
        ? { fields: {}, text: 'This result can no longer get a name: names can be added up to 15 minutes after the game.' }
        : {}
    );
  }

  return (
    <form className="form quiz-name" noValidate onSubmit={handleSubmit}>
      <FormField label="Your nickname" name="nickname" maxLength={20} autoComplete="nickname"
        hint="Shown publicly. 3 to 20 characters: letters, digits, spaces, _ . or -" error={errors.nickname} />
      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Put me on the leaderboard'}
        </button>
      </div>
    </form>
  );
}
