import FormField from '../components/FormField.jsx';
import useFormSubmit from '../hooks/useFormSubmit.js';
import { both, useT } from '../language.js';
import { findNicknameError } from './quizHelpers.js';

/** After a top 10 result: put a nickname on the public leaderboard. No account needed. */
export default function NicknameForm({ onSave }) {
  const t = useT();
  const { errors, message, busy, submit } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const nickname = event.currentTarget.elements.nickname.value.trim().toUpperCase();
    const error = findNicknameError(nickname);
    submit(event.currentTarget, error ? { nickname: error } : {}, () => onSave(nickname), (problem) =>
      problem.status === 429
        ? { fields: {}, text: both('Too many results this hour. Try again later.', 'Te veel uitslagen dit uur. Probeer het later opnieuw.') }
        : {}
    );
  }

  return (
    <form className="form quiz-name" noValidate onSubmit={handleSubmit}>
      <FormField label={t('Your initials', 'Je initialen')} name="nickname" maxLength={3} autoComplete="off" autoCapitalize="characters"
        spellCheck={false} hint={t('3 letters or digits, shown publicly.', '3 letters of cijfers, openbaar getoond.')} error={errors.nickname} />
      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? t('Saving...', 'Opslaan...') : t('Add to the top 10', 'In de top 10 zetten')}
        </button>
      </div>
    </form>
  );
}
