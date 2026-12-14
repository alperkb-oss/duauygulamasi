import { useEffect, useState } from 'react';

export type QuranReaderSession = {
  surahNumber: number | null;
  startAyah: number | null;
  showArabic: boolean;
  showPronunciation: boolean;
  showTranslation: boolean;
};

const initialState: QuranReaderSession = {
  surahNumber: null,
  startAyah: null,
  showArabic: true,
  showPronunciation: true,
  showTranslation: true,
};

let session: QuranReaderSession = initialState;
const listeners = new Set<() => void>();

export function getQuranReaderSession(): QuranReaderSession {
  return session;
}

export function updateQuranReaderSession(patch: Partial<QuranReaderSession>) {
  session = { ...session, ...patch };
  listeners.forEach((l) => l());
}

export function useQuranReaderSession(): [
  QuranReaderSession,
  (patch: Partial<QuranReaderSession>) => void,
] {
  const [, force] = useState(0);
  useEffect(() => {
    const listener = () => force((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return [session, updateQuranReaderSession];
}
