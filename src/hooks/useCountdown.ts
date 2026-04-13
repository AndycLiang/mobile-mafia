import { useEffect, useMemo, useState } from 'react';

const clamp = (n: number) => (n < 0 ? 0 : n);

export const useCountdown = (endsAt?: string | null) => {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!endsAt) {
      setRemainingMs(0);
      return;
    }

    const tick = () => {
      const diff = new Date(endsAt).valueOf() - Date.now();
      setRemainingMs(clamp(diff));
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  const formatted = useMemo(() => {
    const totalSeconds = Math.floor(remainingMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, [remainingMs]);

  return {
    remainingMs,
    remainingSeconds: Math.floor(remainingMs / 1000),
    formatted,
    progress: endsAt
      ? clamp((new Date(endsAt).valueOf() - Date.now()) / (4 * 60 * 60 * 1000))
      : 0,
  };
};
