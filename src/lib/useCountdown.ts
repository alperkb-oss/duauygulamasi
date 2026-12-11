import { useEffect, useState } from 'react';
import type { PrayerTimesData, NextPrayerInfo } from './prayerTimesTypes';

function getTimeZoneOffsetMs(timestamp: number, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const parts = dtf.formatToParts(new Date(timestamp));
  const get = (type: string) => parseInt(parts.find((p) => p.type === type)?.value || '0', 10);
  let hour = get('hour');
  if (hour === 24) hour = 0;
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  return asUtc - Math.floor(timestamp / 1000) * 1000;
}

// Absolute UTC timestamp for a wall-clock date+time in the given timezone (DST-safe).
function zonedTimeToTimestamp(dateStr: string, timeStr: string, timeZone: string): number {
  const [dd, mm, yyyy] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  const guess = Date.UTC(yyyy, mm - 1, dd, h, mi, 0);
  const offset1 = getTimeZoneOffsetMs(guess, timeZone);
  let ts = guess - offset1;
  const offset2 = getTimeZoneOffsetMs(ts, timeZone);
  if (offset2 !== offset1) ts = guess - offset2;
  return ts;
}

export function getNextPrayerTarget(
  data: PrayerTimesData | null,
  tomorrowData: PrayerTimesData | null,
  nextPrayer: NextPrayerInfo | null,
): number | null {
  if (!data || !nextPrayer || !nextPrayer.timeAvailable || !nextPrayer.time) return null;
  if (nextPrayer.isTomorrow) {
    // Never substitute today's Fajr when tomorrow data is missing
    if (!tomorrowData) return null;
    return zonedTimeToTimestamp(tomorrowData.date, tomorrowData.timings.fajr, tomorrowData.timezone);
  }
  return zonedTimeToTimestamp(data.date, nextPrayer.time, data.timezone);
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

// Ticks once per second while visible; pauses when hidden and resyncs on foreground return.
export function useCountdown(targetTs: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (targetTs == null) return;
    let intervalId: number | undefined;
    const start = () => {
      if (intervalId == null) {
        intervalId = window.setInterval(() => setNow(Date.now()), 1000);
      }
    };
    const stop = () => {
      if (intervalId != null) {
        clearInterval(intervalId);
        intervalId = undefined;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNow(Date.now());
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [targetTs]);

  if (targetTs == null) return null;
  const remaining = Math.floor((targetTs - now) / 1000);
  if (remaining <= 0) return 0;
  return remaining;
}
