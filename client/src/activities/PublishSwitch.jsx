import { useState } from 'react';
import { say, useT } from '../language.js';

/**
 * For an editor: a "Published" switch that saves at once, shaped like the switches on every other site. Off: a grey
 * track with the knob on the left. On: a blue track with the knob on the right.
 * @param onToggle (isPublished) => Promise: saves the new state, throws when that fails
 */
export default function PublishSwitch({ checked, onToggle }) {
  const t = useT();
  const [state, setState] = useState({ busy: false, error: '' });

  async function toggle() {
    setState({ busy: true, error: '' });
    try {
      await onToggle(!checked);
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: error.text ?? error.message });
    }
  }

  return (
    <div className="publish-switch-row">
      <button type="button" role="switch" aria-checked={checked} className="publish-switch" onClick={toggle} disabled={state.busy}>
        <span className="publish-switch__track" aria-hidden="true"><span className="publish-switch__knob" /></span>
        {t('Published', 'Gepubliceerd')}
      </button>
      {state.error && <p className="form-message is-error" role="alert">{say(state.error)}</p>}
    </div>
  );
}
