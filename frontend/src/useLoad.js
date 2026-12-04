import { useCallback, useEffect, useRef, useState } from 'react';

export function useLoad(loader, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;

    try {
      const data = await loader();
      if (request === latestRequest.current) {
        setState({ data, error: '', loading: false });
      }
    } catch (error) {
      if (request === latestRequest.current) {
        setState((previous) => ({ ...previous, error: error.message, loading: false }));
      }
    }
  }, deps);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
