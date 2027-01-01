import { useEffect, useState } from 'react';
import { MoonStar, X } from 'lucide-react';
import { useI18n, localeTag } from '@/lib/i18n';
import {
  getMatchingIslamicEvents,
  getHijriSupport,
  toHijriDate,
  addDays,
  type MatchedIslamicEvent,
} from '@/lib/islamicCalendar';

type IslamicDayInfoProps = {
  /** Injectable "now" for testing; defaults to the real clock. */
  now?: Date;
};

export function IslamicDayInfo({ now }: IslamicDayInfoProps) {
  const { t, lang } = useI18n();
  const locale = localeTag(lang);
  const support = getHijriSupport();
  const currentDate = now ?? new Date();

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onDocPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (!(target instanceof Element) || !target.closest('[data-islamic-popover]')) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocPointer);
    document.addEventListener('touchstart', onDocPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocPointer);
      document.removeEventListener('touchstart', onDocPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!support.available) {
    return <p className="text-xs text-midnight-400">{t('islamic.unavailable')}</p>;
  }

  const hijri = toHijriDate(currentDate, support.calendar);
  if (!hijri) {
    return <p className="text-xs text-midnight-400">{t('islamic.unavailable')}</p>;
  }

  const matches: MatchedIslamicEvent[] = getMatchingIslamicEvents(currentDate, support.calendar);
  const hijriText = currentDate.toLocaleDateString(`${locale}-u-ca-${support.calendar}`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const hijriDisplay = (m: MatchedIslamicEvent): string => {
    // Night events are observed on the civil date whose EVENING the Hijri
    // night begins, so the printed Hijri date is that of the next civil day.
    const civilRef = m.relation === 'tonight-evening' ? addDays(currentDate, 1) : currentDate;
    return civilRef.toLocaleDateString(`${locale}-u-ca-${support.calendar}`, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  return (
    <div className="relative inline-block space-y-0.5" data-islamic-popover>
      <p className="flex items-center gap-1.5 text-xs text-midnight-400">
        <MoonStar className="h-3.5 w-3.5 shrink-0 text-natural-teal" strokeWidth={2} />
        <span>{hijriText}</span>
      </p>

      {matches.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          onMouseEnter={() => setOpen(true)}
          onFocus={() => setOpen(true)}
          className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 text-start text-xs font-medium text-natural-teal hover:text-natural-ink transition-colors"
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <span>{matches.map((m) => t(m.event.nameKey)).join(' · ')}</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={t('islamic.disclaimerTitle')}
          className="absolute top-full mt-2 z-50 w-72 max-h-72 overflow-y-auto rounded-2xl border border-natural-border/70 bg-natural-ivory shadow-lg p-4 space-y-3 animate-scale-in end-0"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-natural-ink">
              {t('islamic.disclaimerTitle')}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-midnight-400 hover:text-natural-ink transition-colors"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-natural-secondary">
            {t('islamic.disclaimerBody')}
          </p>
          {matches.length > 0 && (
            <div className="space-y-2.5 border-t border-natural-border/60 pt-3">
              {matches.map((m) => (
                <div key={m.event.id} className="space-y-0.5">
                  <p className="text-sm font-medium text-natural-teal">
                    {t(m.event.nameKey)}
                  </p>
                  <p className="text-xs text-midnight-400">
                    {t('islamic.hijriDate')}: {hijriDisplay(m)}
                  </p>
                  <p className="text-xs leading-relaxed text-natural-secondary">
                    {t(m.event.descKey)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
