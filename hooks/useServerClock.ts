'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

// Fetches the current time from the backend once (not the device's system
// clock), then ticks locally from that point on using an offset — so the
// displayed time stays correct even if the visitor's own clock is wrong.
export function useServerClock() {
  const [now, setNow] = useState<Date | null>(null);
  const baseline = useRef<{ serverEpochMs: number; capturedAt: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const monotonicNow = () => performance.now();
    const tick = () => {
      if (!baseline.current) return;
      const { serverEpochMs, capturedAt } = baseline.current;
      setNow(new Date(serverEpochMs + monotonicNow() - capturedAt));
    };

    api.get('/time', { silent: true })
      .then(({ data }) => {
        if (cancelled) return;
        baseline.current = { serverEpochMs: new Date(data.now).getTime(), capturedAt: monotonicNow() };
        tick();
      })
      .catch(() => {
        // Do not display a potentially wrong device clock when the server is unreachable.
        baseline.current = null;
        setNow(null);
      });

    const interval = setInterval(tick, 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return now;
}
