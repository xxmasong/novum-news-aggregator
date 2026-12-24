import { useEffect, useState } from 'react';
import { get } from '@/services/ApiService';
import type { SeriesDetail, SeriesIndex } from '@/types/series';

function useGet<T>(url: string, ok: (data: any) => boolean) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState<'missing' | 'network' | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(null);
    setLoading(true);
    get(url)
      .then((res) => {
        if (!live) return;
        if (res?.status === 200 && ok(res.data?.data)) setData(res.data.data);
        else setFailed('network');
      })
      .catch((reason) => live && setFailed(reason?.response?.status === 404 ? 'missing' : 'network'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, attempt]);

  return { data, failed, loading, retry: () => setAttempt((n) => n + 1) };
}

export function useSeriesIndex() {
  return useGet<SeriesIndex>('/api/news/series', (data) => Array.isArray(data?.series));
}

export function useSeriesDetail(key: string) {
  return useGet<SeriesDetail>(`/api/news/series/${encodeURIComponent(key)}`, (data) => !!data?.series && Array.isArray(data?.points));
}
