import { useState } from 'react';
import { AlertCircle, Check, ChevronLeft, Loader2, MapPin, Navigation } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { SavedLocation, LocationMode } from '@/lib/prayerTimesTypes';
import { getDisplayCountryName } from '@/lib/reverseGeocode';
import { usePlaceLabel } from '@/lib/usePlaceLabel';
import type { AutoEnableFailure } from '@/lib/usePrayerTimes';
import type { TranslationKey } from '@/lib/translations';

type LocationManagementViewProps = {
  location: SavedLocation | null;
  onBack: () => void;
  onSelectAuto: () => Promise<void>;
  onSelectManual: () => void;
};

export function LocationManagementView({
  location,
  onBack,
  onSelectAuto,
  onSelectManual,
}: LocationManagementViewProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<LocationMode>(location?.locationMode ?? 'auto');
  const [busy, setBusy] = useState(false);
  const [autoFailure, setAutoFailure] = useState<AutoEnableFailure | null>(null);

  const activeMode = location?.locationMode ?? null;
  const { label: autoPlaceLabel, resolving: nameResolving } = usePlaceLabel(
    location?.locationMode === 'auto' ? location : null,
  );

  const currentLabel = (() => {
    if (!location) return t('prayerTimes.noLocation');
    if (location.locationMode === 'auto') {
      if (nameResolving) return t('prayerTimes.autoResolvingName');
      return autoPlaceLabel ?? t('prayerTimes.autoLocationLabel');
    }
    const country = location.country ? getDisplayCountryName(location.country) : null;
    return [location.city, country].filter(Boolean).join(', ') || t('prayerTimes.noLocation');
  })();

  const handleAuto = async () => {
    setMode('auto');
    setAutoFailure(null);
    setBusy(true);
    try {
      await onSelectAuto();
      setBusy(false);
    } catch (err: unknown) {
      setBusy(false);
      const reason = (err as { reason?: AutoEnableFailure })?.reason;
      setAutoFailure(reason ?? 'error');
    }
  };

  const handleContinue = () => {
    if (mode === 'auto') {
      if (activeMode === 'auto') {
        onBack();
        return;
      }
      void handleAuto();
    } else {
      onSelectManual();
    }
  };

  const failureMessage: TranslationKey | null =
    autoFailure === 'denied' ? 'prayerTimes.autoEnableDenied'
    : autoFailure === 'timeout' ? 'prayerTimes.autoEnableTimeout'
    : autoFailure === 'unavailable' ? 'prayerTimes.autoEnableUnavailable'
    : autoFailure === 'error' ? 'prayerTimes.autoEnableUnknown'
    : null;

  const continueLabel: TranslationKey =
    mode === 'auto'
      ? (activeMode === 'auto' ? 'common.back' : 'prayerTimes.continue')
      : 'prayerTimes.continue';

  return (
    <div className="px-4 pt-6 pb-24 space-y-5 animate-fade-in w-full max-w-md mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-natural-surface flex items-center justify-center text-natural-ink hover:text-natural-teal transition-colors border border-natural-border"
          aria-label={t('common.back')}
        >
          <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
        </button>
        <h1 className="text-2xl font-display font-bold text-natural-ink">{t('prayerTimes.locationManage')}</h1>
      </div>

      <p className="text-sm text-natural-secondary text-center">{t('prayerTimes.locationManageDesc')}</p>

      {/* Active location card */}
      <div className="glass-card p-4 space-y-2">
        <p className="text-xs text-natural-secondary uppercase tracking-wider">{t('prayerTimes.currentLocation')}</p>
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-natural-teal shrink-0" />
          <span className="text-sm font-medium text-natural-ink truncate">{currentLabel}</span>
        </div>
        {activeMode && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-natural-ivory/70 border border-natural-border text-[10px] text-natural-secondary">
            {t(activeMode === 'auto' ? 'prayerTimes.modeAuto' : 'prayerTimes.modeManual')}
          </span>
        )}
      </div>

      {/* Mode options */}
      <div className="space-y-3">
        <p className="text-xs text-natural-secondary uppercase tracking-wider px-1">{t('prayerTimes.selectMode')}</p>

        <button
          onClick={() => setMode('auto')}
          aria-pressed={mode === 'auto'}
          className={`w-full rounded-2xl p-4 text-start border transition-colors ${
            mode === 'auto'
              ? 'bg-natural-ivory border-natural-teal ring-1 ring-natural-teal'
              : 'bg-natural-surface border-natural-border hover:border-natural-teal/40'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="text-sm font-semibold text-natural-ink block">{t('prayerTimes.modeAuto')}</span>
              <span className="text-xs text-natural-secondary block mt-0.5">{t('prayerTimes.modeAutoDesc')}</span>
            </span>
            {mode === 'auto' ? (
              <Check className="w-5 h-5 text-natural-teal shrink-0" />
            ) : (
              <Navigation className="w-5 h-5 text-natural-secondary shrink-0" />
            )}
          </div>
        </button>

        <button
          onClick={() => setMode('manual')}
          aria-pressed={mode === 'manual'}
          className={`w-full rounded-2xl p-4 text-start border transition-colors ${
            mode === 'manual'
              ? 'bg-natural-ivory border-natural-teal ring-1 ring-natural-teal'
              : 'bg-natural-surface border-natural-border hover:border-natural-teal/40'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="text-sm font-semibold text-natural-ink block">{t('prayerTimes.modeManual')}</span>
              <span className="text-xs text-natural-secondary block mt-0.5">{t('prayerTimes.modeManualDesc')}</span>
            </span>
            {mode === 'manual' ? (
              <Check className="w-5 h-5 text-natural-teal shrink-0" />
            ) : (
              <MapPin className="w-5 h-5 text-natural-secondary shrink-0" />
            )}
          </div>
        </button>
      </div>

      {failureMessage && (
        <div className="glass-card p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-natural-ink leading-relaxed">{t(failureMessage)}</p>
            {mode === 'auto' && (
              <button
                onClick={() => void handleAuto()}
                className="mt-2 text-xs font-medium text-natural-teal hover:underline"
              >
                {t('prayerTimes.retry')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Confirm / cancel */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="flex-1 btn-ghost">
          {t('common.cancel')}
        </button>
        <button
          onClick={handleContinue}
          disabled={busy}
          className="flex-1 btn-primary flex items-center justify-center gap-2"
        >
          {busy && (
            <Loader2 className="w-4 h-4 animate-spin" />
          )}
          {busy ? t('prayerTimes.autoLocating') : t(continueLabel)}
        </button>
      </div>
    </div>
  );
}
