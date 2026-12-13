import { useState } from 'react';

/**
 * The API's messages per field, under the names of the inputs: 'GitHubUrl' becomes 'gitHubUrl', '$.date' becomes
 * 'date', 'Tags[1]' becomes 'tags' and 'Images[0].Url' becomes 'images[0].url'.
 */
function toFieldErrors(apiErrors) {
  return Object.fromEntries(
    Object.entries(apiErrors).map(([name, messages]) => {
      const field = name.replace('$.', '').replace(/\[\d+\]$/, '');
      return [field.replace(/(^|\.)[A-Z]/g, (start) => start.toLowerCase()), messages[0]];
    })
  );
}

/**
 * What every form does when it is sent: show mistakes at the fields, go to the first one, block the button while
 * the API is busy and show what the API answers.
 */
export default function useFormSubmit() {
  const [errors, setErrors] = useState({}); // per field name
  const [message, setMessage] = useState(''); // for the form as a whole
  const [busy, setBusy] = useState(false);

  /** Returns true when there is at least one error at a field of this form. */
  function showErrors(form, nextErrors) {
    setErrors(nextErrors);
    const firstInvalid = [...form.elements].find((element) => nextErrors[element.name]);
    firstInvalid?.focus();
    return Boolean(firstInvalid);
  }

  /**
   * @param {HTMLFormElement} form
   * @param {Object<string, string>} ownErrors mistakes found by the form itself; nothing is sent if there are any
   * @param {() => Promise} send the call to the API, and what to do after it succeeds
   * @param {(error) => {fields?: Object<string, string>, text?: string}} explain own texts for an error
   */
  async function submit(form, ownErrors, send, explain = () => ({})) {
    setMessage('');
    if (showErrors(form, ownErrors)) return;

    setBusy(true);
    try {
      await send();
    } catch (error) {
      const { fields = toFieldErrors(error.errors ?? {}), text = error.message } = explain(error);
      if (!showErrors(form, fields)) setMessage(text);
    } finally {
      setBusy(false);
    }
  }

  return { errors, message, busy, submit, clearErrors: () => setErrors({}) };
}
