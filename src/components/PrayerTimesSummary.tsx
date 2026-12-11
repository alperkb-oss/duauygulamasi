import { useMemo } from 'react';
import { MapPin, Sunrise, Sun, CloudSun, Sunset, Moon, ChevronRight, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { usePrayerTimes } from '@/lib/usePrayerTimes';
import { useCountdown, getNextPrayerTarget, formatCountdown } from '@/lib/useCountdown';
import type { PrayerId } from '@/lib/prayerTimesTypes';
import type { TranslationKey } from '@/lib/translations';

type PrayerTimesSummaryProps = {
  onOpen: () => void;
};

const PRAYER_META: { id: PrayerId; labelKey: TranslationKey; icon: typeof Sunrise }[] = [
  { id: 'fajr', labelKey: 'prayerTimes.fajr', icon: Sunrise },
  { id: 'sunrise', labelKey: 'prayerTimes.sunrise', icon: Sun },
  { id: 'dhuhr', labelKey: 'prayerTimes.dhuhr', icon: CloudSun },
  { id: 'asr', labelKey: 'prayerTimes.asr', icon: Sun },
  { id: 'maghrib', labelKey: 'prayerTimes.magrib', icon: Sunset },
  { id: 'isha', labelKey: 'prayerTimes.isha', icon: Moon },
];

export function PrayerTimesSummary({ onOpen }: PrayerTimesSummaryProps) {
  const { t } = useI18n();
  const { location, data, tomorrowData, loading, error, nextPrayer } = usePrayerTimes();
  const targetTs = getNextPrayerTarget(data, tomorrowData, nextPrayer);
  const remaining = useCountdown(targetTs);

  const locationLabel = useMemo(() => {
    if (!location) return t('prayerTimes.noLocation');
    if (location.city && location.country) return `${location.city}, ${location.country}`;
    if (location.locationMode === 'auto') {
      return t('prayerTimes.autoLocationLabel');
    }
    return location.country || t('prayerTimes.noLocation');
  }, [location, t]);

  const isNextToday = (id: PrayerId) => nextPrayer?.id === id && !nextPrayer.isTomorrow;

  return (
    <button
      onClick={onOpen}
      className="w-full rounded-2xl bg-natural-sage border border-natural-border/80 p-4 text-start active:scale-[0.99] transition-transform"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-natural-teal shrink-0" />
          <span className="text-xs font-medium text-natural-secondary truncate">{locationLabel}</span>
        </div>
        <ChevronRight className="w-4 h-4 text-natural-teal shrink-0 rtl:rotate-180" />
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-5 text-natural-secondary">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-xs">{t('prayerTimes.loading')}</span>
        </div>
      ) : error && !data ? (
        <div className="py-5 text-center">
          <span className="text-xs text-natural-secondary">{t('prayerTimes.error')}</span>
        </div>
      ) : data ? (
        <>
          <div className="flex items-baseline justify-between gap-2 mt-2.5">
            <span className="text-[10px] uppercase tracking-wider text-natural-secondary">
              {t('prayerTimes.nextPrayer')}
            </span>
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-base font-display font-bold text-natural-teal truncate">
                {nextPrayer ? t(nextPrayer.labelKey as TranslationKey) : '—'}
              </span>
              {nextPrayer?.timeAvailable ? (
                <span className="text-sm font-mono font-semibold tabular-nums text-natural-teal">
                  {nextPrayer.time}
                </span>
              ) : nextPrayer ? (
                <span className="text-xs text-natural-secondary">
                  {t('prayerTimes.tomorrow')} · {t('prayerTimes.timeUnavailable')}
                </span>
              ) : null}
            </div>
          </div>
          {remaining != null && (
            <p className="text-xs font-mono font-semibold tabular-nums text-natural-teal text-end mt-0.5">
              {formatCountdown(remaining)}
            </p>
          )}

          <div className="grid grid-cols-3 gap-1.5 mt-3">
            {PRAYER_META.map(({ id, labelKey, icon: Icon }) => {
              const highlighted = isNextToday(id);
              return (
                <div
                  key={id}
                  className={`rounded-xl px-2 py-1.5 border ${
                    highlighted
                      ? 'bg-natural-ivory border-natural-teal/50'
                      : 'bg-natural-ivory/60 border-natural-border/60'
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <Icon
                      className={`w-3 h-3 shrink-0 ${highlighted ? 'text-natural-teal' : 'text-natural-secondary'}`}
                    />
                    <span
                      className={`text-[11px] truncate ${
                        highlighted ? 'font-semibold text-natural-teal' : 'text-natural-secondary'
                      }`}
                    >
                      {t(labelKey as TranslationKey)}
                    </span>
                  </div>
                  <span
                    className={`block text-[11px] font-mono tabular-nums mt-0.5 ${
                      highlighted ? 'font-bold text-natural-teal' : 'text-natural-ink'
                    }`}
                  >
                    {data.timings[id]}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : !location ? (
        <div className="py-5 text-center">
          <span className="text-xs text-natural-secondary">{t('prayerTimes.noLocation')}</span>
        </div>
      ) : null}
    </button>
  );
}
