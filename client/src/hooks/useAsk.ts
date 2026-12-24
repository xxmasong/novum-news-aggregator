import { useEffect, useRef, useState } from 'react';
import { ask, AskFailure } from '@/services/AskService';
import { AskError, AskResponse } from '@/types/ask';

/** Runs the question in `q` whenever it changes; `retry` asks it again. */
export default function useAsk(q: string) {
  const [data, setData] = useState<AskResponse | null>(null);
  const [error, setError] = useState<AskError | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    if (!q) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    ask(q)
      .then((res) => {
        if (mine === seq.current) setData(res);
      })
      .catch((e) => {
        if (mine === seq.current) {
          setData(null);
          setError(e instanceof AskFailure ? e.kind : 'network');
        }
      })
      .finally(() => {
        if (mine === seq.current) setLoading(false);
      });
  }, [q, attempt]);

  return { data, error, loading, retry: () => setAttempt((n) => n + 1) };
}
