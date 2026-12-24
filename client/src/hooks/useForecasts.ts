import { useEffect, useState } from 'react';
import { get } from '@/services/ApiService';
import type { ForecastArea, ForecastIndex } from '@/types/forecast';

export default function useForecasts(area?: ForecastArea) {
  const [data, setData] = useState<ForecastIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setFailed(false);
    setLoading(true);
    get('/api/forecasts', area ? { area } : undefined)
      .then((res) => {
        if (!live) return;
        if (res?.status === 200 && Array.isArray(res.data?.data?.forecasts)) setData(res.data.data);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [area]);

  return { data, failed, loading };
}
