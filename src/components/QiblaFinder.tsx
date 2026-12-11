import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, RefreshCw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/translations';
import {
  AutoEnableError,
  GeoPermissionError,
  requestGeolocationPosition,
} from '@/lib/usePrayerTimes';
import { bearingSector, qiblaBearing, type QiblaSector } from '@/lib/qibla';

type QiblaFinderProps = {
  onBack: () => void;
};

type GeoState =
  | { status: 'locating' }
  | { status: 'error'; messageKey: TranslationKey }
  | { status: 'ready'; bearing: number };

type CompassState = 'idle' | 'active' | 'denied';

const SECTOR_KEYS: Record<QiblaSector, TranslationKey> = {
  N: 'qibla.north',
  NE: 'qibla.northEast',
  E: 'qibla.east',
  SE: 'qibla.southEast',
  S: 'qibla.south',
  SW: 'qibla.southWest',
  W: 'qibla.west',
  NW: 'qibla.northWest',
};

type OrientationEventWithCompass = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
};

type DeviceOrientationEventCtor = {
  requestPermission?: () => Promise<'granted' | 'denied' | 'default'>;
};

function getDeviceOrientationCtor(): (DeviceOrientationEventCtor & typeof DeviceOrientationEvent) | null {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
    ? (window.DeviceOrientationEvent as DeviceOrientationEventCtor & typeof DeviceOrientationEvent)
    : null;
}

function getScreenAngle(): number {
  const orientation = window.screen?.orientation;
  if (orientation && typeof orientation.angle === 'number') return orientation.angle;
  const legacy = (window as Window & { orientation?: number }).orientation;
  return typeof legacy === 'number' ? Math.abs(legacy) : 0;
}

// Cardinals are placed clockwise starting at the top; dial is LTR by nature.
const CARDINALS: { label: string; x: number; y: number; major: boolean }[] = [
  { label: 'N', x: 100, y: 26, major: true },
  { label: 'NE', x: 152, y: 48, major: false },
  { label: 'E', x: 174, y: 100, major: true },
  { label: 'SE', x: 152, y: 152, major: false },
  { label: 'S', x: 100, y: 174, major: true },
  { label: 'SW', x: 48, y: 152, major: false },
  { label: 'W', x: 26, y: 100, major: true },
  { label: 'NW', x: 48, y: 48, major: false },
];

export function QiblaFinder({ onBack }: QiblaFinderProps) {
  const { t } = useI18n();

  const [geo, setGeo] = useState<GeoState>({ status: 'locating' });
  const [liveHeading, setLiveHeading] = useState<number | null>(null);
  const [compassState, setCompassState] = useState<CompassState>('idle');
  const requestSeq = useRef(0);

  const orientationCtor = getDeviceOrientationCtor();
  const needsPermission =
    orientationCtor !== null && typeof orientationCtor.requestPermission === 'function';

  const locate = useCallback(async () => {
    const seq = ++requestSeq.current;
    setGeo({ status: 'locating' });
    try {
      const loc = await requestGeolocationPosition();
      if (seq !== requestSeq.current) return;
      const lat = loc.latitude;
      const lng = loc.longitude;
      if (
        lat == null ||
        lng == null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180
      ) {
        setGeo({ status: 'error', messageKey: 'prayerTimes.geoError' });
        return;
      }
      setGeo({ status: 'ready', bearing: qiblaBearing(lat, lng) });
    } catch (err) {
      if (seq !== requestSeq.current) return;
      if (err instanceof GeoPermissionError) {
        setGeo({ status: 'error', messageKey: 'prayerTimes.geoDenied' });
      } else if (err instanceof AutoEnableError) {
        const key: TranslationKey =
          err.reason === 'timeout'
            ? 'prayerTimes.autoEnableTimeout'
            : err.reason === 'unavailable'
              ? 'prayerTimes.geoUnavailable'
              : 'prayerTimes.geoError';
        setGeo({ status: 'error', messageKey: key });
      } else {
        setGeo({ status: 'error', messageKey: 'prayerTimes.geoError' });
      }
    }
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  // iOS Safari gates motion/compass access behind an explicit user gesture.
  const enableCompass = useCallback(async () => {
    try {
      const ctor = getDeviceOrientationCtor();
      if (ctor?.requestPermission) {
        const result = await ctor.requestPermission();
        if (result !== 'granted') {
          setCompassState('denied');
          return;
        }
      }
      setCompassState('active');
    } catch {
      setCompassState('denied');
    }
  }, []);

  // Non-iOS platforms start listening immediately; if no reliable heading
  // arrives the screen simply stays in static mode.
  useEffect(() => {
    if (!needsPermission) setCompassState('active');
  }, [needsPermission]);

  useEffect(() => {
    if (compassState !== 'active') return;

    const handle = (event: Event) => {
      const e = event as OrientationEventWithCompass;
      if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
        setLiveHeading(e.webkitCompassHeading);
        return;
      }
      if (e.alpha == null) return;
      if (e.absolute) {
        setLiveHeading((360 - e.alpha + getScreenAngle() + 360) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handle, true);
    window.addEventListener('deviceorientation', handle, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handle, true);
      window.removeEventListener('deviceorientation', handle, true);
    };
  }, [compassState]);

  const isLive = liveHeading != null;
  const relativeBearing =
    geo.status === 'ready'
      ? isLive
        ? (geo.bearing - (liveHeading as number) + 360) % 360
        : geo.bearing
      : null;

  return (
    <div className="px-4 pt-6 pb-24 space-y-5 animate-fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-emerald-900/60 flex items-center justify-center text-midnight-300 hover:text-gold-400 transition-colors border border-emerald-800/40"
          aria-label={t('common.back')}
        >
          <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
        </button>
        <h1 className="text-2xl font-display font-bold text-gold-100">{t('qibla.title')}</h1>
      </div>

      {geo.status === 'locating' && (
        <div className="flex flex-col items-center justify-center min-h-[40vh] space-y-4">
          <div className="w-8 h-8 border-2 border-gold-400/30 border-t-gold-400 rounded-full animate-spin" />
          <p className="text-sm text-midnight-400">{t('prayerTimes.autoLocating')}</p>
        </div>
      )}

      {geo.status === 'error' && (
        <div className="flex flex-col items-center justify-center min-h-[40vh] px-6 text-center space-y-4">
          <p className="text-sm text-midnight-300 leading-relaxed">
            {t('qibla.locationNeeded')}
          </p>
          <p className="text-sm text-midnight-400 leading-relaxed">
            {t(geo.messageKey)}
          </p>
          <button onClick={locate} className="btn-primary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            {t('prayerTimes.retry')}
          </button>
        </div>
      )}

      {geo.status === 'ready' && relativeBearing != null && (
        <>
          <div
            dir="ltr"
            className="flex justify-center"
            role="img"
            aria-label={`${t('qibla.bearing')}: ${Math.round(geo.bearing)}°`}
          >
            <div className="relative w-full max-w-[280px] aspect-square rounded-full border-2 border-natural-border bg-natural-mint shadow-lg">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" className="text-natural-border" strokeWidth="1.5" />
                <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" className="text-natural-border" strokeWidth="1" strokeDasharray="2 4" />
                {CARDINALS.map((c) => (
                  <text
                    key={c.label}
                    x={c.x}
                    y={c.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={c.major ? 'fill-current text-natural-teal' : 'fill-current text-natural-secondary'}
                    style={{ fontSize: c.major ? 14 : 10, fontWeight: c.major ? 700 : 500 }}
                  >
                    {t(SECTOR_KEYS[c.label as QiblaSector])}
                  </text>
                ))}
                <g transform={`rotate(${relativeBearing} 100 100)`}>
                  <line x1="100" y1="100" x2="100" y2="38" stroke="currentColor" className="text-natural-teal" strokeWidth="3.5" strokeLinecap="round" />
                  <polygon points="100,24 92,42 108,42" className="fill-current text-natural-teal" />
                  <rect x="93" y="106" width="14" height="14" rx="2" className="fill-current text-natural-gold" />
                </g>
                <circle cx="100" cy="100" r="5" className="fill-current text-natural-teal" />
              </svg>
            </div>
          </div>

          <div className="text-center space-y-1" dir="ltr">
            <p className="text-3xl font-display font-bold text-natural-ink tabular-nums">
              {Math.round(geo.bearing)}°
            </p>
            <p className="text-sm text-natural-secondary">{t('qibla.bearing')} · {t(SECTOR_KEYS[bearingSector(geo.bearing)])}</p>
          </div>

          <div className="glass-card p-4 text-center space-y-2">
            {isLive ? (
              <p className="text-sm text-midnight-300 leading-relaxed">{t('qibla.holdFlat')}</p>
            ) : compassState === 'denied' ? (
              <p className="text-sm text-midnight-300 leading-relaxed">{t('qibla.compassDenied')}</p>
            ) : (
              <p className="text-sm text-midnight-300 leading-relaxed">{t('qibla.compassUnavailable')}</p>
            )}
            {needsPermission && compassState === 'idle' && (
              <button onClick={enableCompass} className="btn-primary w-full">
                {t('qibla.enableCompass')}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
