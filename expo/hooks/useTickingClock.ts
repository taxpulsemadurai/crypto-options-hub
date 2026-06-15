import { useState, useEffect, useRef } from "react";

/**
 * Hook that takes a base timestamp (epoch ms) and returns an object
 * with live display strings that update every second, reflecting the
 * user's local timezone.
 *
 * - `displayTime`: formatted local time (HH:MM:SS)
 * - `relativeLabel`: human-readable relative time (e.g. "12s ago")
 * - `tickingNowMs`: the current epoch ms, updated every second
 *
 * This prevents the "stagnant timestamp" problem where dataUpdatedAt
 * only changes when React Query completes a fetch.
 */
export function useTickingClock(baseTimestamp: number) {
  const [now, setNow] = useState(Date.now());
  const rafRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    rafRef.current = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      if (rafRef.current) clearInterval(rafRef.current);
    };
  }, []);

  const displayTime = formatLocalTime(baseTimestamp);
  const relativeLabel = relativeTime(baseTimestamp, now);

  return { displayTime, relativeLabel, tickingNowMs: now } as const;
}

/** Format epoch ms to HH:MM:SS in device local timezone (auto-detects IST etc.) */
function formatLocalTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Short relative label like "just now", "12s ago", "5m ago" */
function relativeTime(timestamp: number, now: number): string {
  const seconds = Math.floor((now - timestamp) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}
