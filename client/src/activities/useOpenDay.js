import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/**
 * The open day and run are in the address (?day=…&run=…), so the browser's Back closes them too. Each step opened from
 * the calendar remembers how deep it is, so Close goes back past all of them; an address opened as it is gets replaced.
 * @param planId put in the address too, so the plan stays chosen; null for the demo
 */
export default function useOpenDay(planId) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const depth = useLocation().state?.planDepth ?? 0;

  function open(day, run) {
    const next = new URLSearchParams(params);
    if (planId) next.set('plan', planId);
    next.set('day', day);
    if (run) next.set('run', run); else next.delete('run');
    setParams(next, { state: { planDepth: depth + 1 } });
  }

  function close() {
    if (depth > 0) {
      navigate(-depth);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('day');
    next.delete('run');
    setParams(next, { replace: true });
  }

  return {
    day: params.get('day'),
    run: params.get('run'),
    openDay: (day) => open(day, null),
    openRun: (run) => open(params.get('day'), run),
    back: () => (depth > 1 ? navigate(-1) : open(params.get('day'), null)),
    close
  };
}
