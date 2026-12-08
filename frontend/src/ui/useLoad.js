import { useEffect, useState } from "react";

// Run an async loader when `deps` change and track loading, error and data.
export default function useLoad(loader, deps) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    loader()
      .then((data) => current && setState({ loading: false, error: null, data }))
      .catch((error) => current && setState({ loading: false, error: error.message, data: null }));
    return () => {
      current = false;
    };
  }, [...deps, attempt]);
  return { ...state, retry: () => setAttempt((count) => count + 1) };
}
