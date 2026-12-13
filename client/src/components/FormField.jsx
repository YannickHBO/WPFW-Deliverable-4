/**
 * A label with its input (or textarea), an optional hint and an error message. The hint and the error are linked to
 * the input, so screen readers read them along. Other props go straight to the input.
 */
export default function FormField({ label, name, error, hint, multiline = false, ...inputProps }) {
  const Input = multiline ? 'textarea' : 'input';
  const id = `field-${name}`;

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="form-hint" id={`${id}-hint`}>{hint}</p>}
      <Input
        id={id}
        name={name}
        aria-describedby={`${hint ? `${id}-hint ` : ''}${id}-error`}
        aria-invalid={Boolean(error)}
        {...inputProps}
      />
      <p className="form-error" id={`${id}-error`} hidden={!error}>
        {error}
      </p>
    </div>
  );
}
