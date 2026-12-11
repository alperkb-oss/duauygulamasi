import { useEffect, useState } from 'react';
import { getCachedPlaceName, resolvePlaceName } from './reverseGeocode';
import type { SavedLocation } from './prayerTimesTypes';

type PlaceLabelState = {
  label: string | null;
  resolving: boolean;
};

// Fire-and-forget reverse geocoding for AUTO locations; never blocks prayer-time data.
export function usePlaceLabel(location: SavedLocation | null): PlaceLabelState {
  const [state, setState] = useState<PlaceLabelState>({ label: null, resolving: false });

  const isAuto = location?.locationMode === 'auto';
  const lat = location?.latitude ?? null;
  const lng = location?.longitude ?? null;

  useEffect(() => {
    if (!isAuto || lat == null || lng == null) {
      setState({ label: null, resolving: false });
      return;
    }
    const cached = getCachedPlaceName(lat, lng);
    if (cached !== undefined) {
      setState({ label: cached ? cached.label : null, resolving: false });
      return;
    }
    let cancelled = false;
    setState({ label: null, resolving: true });
    resolvePlaceName(lat, lng).then((resolved) => {
      if (!cancelled) setState({ label: resolved ? resolved.label : null, resolving: false });
    });
    return () => {
      cancelled = true;
    };
  }, [isAuto, lat, lng]);

  return state;
}
