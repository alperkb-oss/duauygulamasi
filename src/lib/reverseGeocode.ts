const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';

export type ResolvedPlaceName = {
  label: string;
  countryCode: string | null;
  city: string | null;
  district: string | null;
};

const labelCache = new Map<string, ResolvedPlaceName | null>();

const inFlightName = new Map<string, Promise<ResolvedPlaceName | null>>();

function roundKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

async function requestName(lat: number, lng: number, signal: AbortSignal): Promise<ResolvedPlaceName | null> {
  const url = `${NOMINATIM_URL}?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&zoom=10&addressdetails=1&accept-language=*`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Reverse geocoding failed with status ${res.status}`);
  const json: unknown = await res.json();
  if (!json || typeof json !== 'object') throw new Error('Malformed reverse-geocoding response');
  const record = json as { address?: Record<string, unknown> };
  const address = record.address;
  if (!address || typeof address !== 'object') throw new Error('Missing address in reverse-geocoding response');

  const rawCity = address.city ?? address.town ?? address.village ?? address.municipality ?? address.county;
  const district = address.city_district ?? address.suburb ?? address.neighbourhood ?? address.district;
  const code = address.country_code;
  const countryCode = typeof code === 'string' ? code.toUpperCase() : null;
  const city = typeof rawCity === 'string' && rawCity.trim() ? rawCity.trim() : null;
  const districtName = typeof district === 'string' && district.trim() ? district.trim() : null;
  if (!city && !countryCode) throw new Error('Reverse-geocoding response lacked city and country');

  const countryDisplay = countryCode ? getDisplayCountryName(countryCode) : null;
  const parts = [districtName, city, countryDisplay].filter((p): p is string => !!p);
  const label = parts.slice(0, 3).join(', ');
  return { label, countryCode, city, district: districtName };
}

export function getCachedPlaceName(lat: number, lng: number): ResolvedPlaceName | null | undefined {
  return labelCache.get(roundKey(lat, lng));
}

export function resolvePlaceName(lat: number, lng: number): Promise<ResolvedPlaceName | null> {
  const key = roundKey(lat, lng);
  if (labelCache.has(key)) return Promise.resolve(labelCache.get(key) ?? null);
  const existing = inFlightName.get(key);
  if (existing) return existing;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  const p = requestName(lat, lng, controller.signal)
    .then((value) => {
      labelCache.set(key, value);
      return value;
    })
    .catch(() => {
      labelCache.set(key, null);
      return null;
    })
    .finally(() => {
      clearTimeout(timer);
      inFlightName.delete(key);
    });
  inFlightName.set(key, p);
  return p;
}

const displayNamesCaches = new Map<string, Intl.DisplayNames>();

export function getDisplayCountryName(countryCode: string): string {
  try {
    if (!/^[A-Z]{2}$/.test(countryCode)) return countryCode;
    let cache = displayNamesCaches.get(countryCode);
    if (!cache) {
      cache = new Intl.DisplayNames([navigator.language || 'en'], { type: 'region' });
      displayNamesCaches.set(countryCode, cache);
    }
    return cache.of(countryCode) ?? countryCode;
  } catch {
    return countryCode;
  }
}
