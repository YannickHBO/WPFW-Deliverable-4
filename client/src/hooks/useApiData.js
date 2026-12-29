import { useEffect, useRef, useState } from 'react';

/**
 * Loads data from the API when the component appears, and again when `id` changes. A reload after something was shown
 * (a change was saved) happens in the background: the page keeps what it shows until the new answer is there, instead of
 * flashing "loading". A reload after an error does show it.
 * @param load an API function: (signal) => Promise for a list, (signal, id) => Promise for one item
 * @returns {{data:any, status:'loading'|'success'|'empty'|'notfound'|'error', reload:() => void}}
 */
export default function useApiData(load, id) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0); // Goes up with every reload, which starts the effect again.
  const quiet = useRef(false); // The next load is a reload: keep showing what is there.
  const loadedId = useRef(id); // A reload for another id is a new load after all.

  useEffect(() => {
    const controller = new AbortController();

    async function run() {
      const keep = quiet.current && loadedId.current === id;
      quiet.current = false;
      loadedId.current = id;
      setStatus((current) => (keep && (current === 'success' || current === 'empty') ? current : 'loading'));
      try {
        const result = await load(controller.signal, id);
        // A newer request has started in the meantime: ignore this older answer.
        if (controller.signal.aborted) return;
        setData(result);
        setStatus(Array.isArray(result) && result.length === 0 ? 'empty' : 'success');
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus(error.status === 404 ? 'notfound' : 'error');
      }
    }

    run();
    // Runs when the id changes or the page closes: cancels the request that is still going.
    return () => controller.abort();
  }, [load, id, attempt]);

  return {
    data,
    status,
    reload: () => {
      quiet.current = true;
      setAttempt((current) => current + 1);
    }
  };
}
