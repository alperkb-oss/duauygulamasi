import type { TranslationKey } from './translations';

export type HijriMonthNumber =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type HijriDate = { year: number; month: HijriMonthNumber; day: number };

export type IslamicEventKind = 'day' | 'night' | 'range' | 'weekday' | 'dynamic';

export type IslamicEvent = {
  id: string;
  kind: IslamicEventKind;
  nameKey: TranslationKey;
  descKey: TranslationKey;
  month?: HijriMonthNumber;
  day?: number;
  fromDay?: number;
  toDay?: number;
  /** 'weekday' events: the Hijri month whose first-weekday Friday this is. */
  weekdayMonth?: HijriMonthNumber;
  /** 'dynamic' events: a check function over the Hijri day and the next civil day's Hijri day. */
  dynamicCheck?: (hijri: HijriDate, nextCivilHijri: HijriDate | null) => boolean;
};

export const ISLAMIC_EVENTS: readonly IslamicEvent[] = [
  {
    id: 'regain',
    kind: 'weekday',
    nameKey: 'islamic.event.regain',
    descKey: 'islamic.event.regain.desc',
    weekdayMonth: 7,
  },
  {
    id: 'rajab-start',
    kind: 'day',
    nameKey: 'islamic.event.rajabStart',
    descKey: 'islamic.event.rajabStart.desc',
    month: 7,
    day: 1,
  },
  {
    id: 'miraj',
    kind: 'night',
    nameKey: 'islamic.event.miraj',
    descKey: 'islamic.event.miraj.desc',
    month: 7,
    day: 27,
  },
  {
    id: 'berat',
    kind: 'night',
    nameKey: 'islamic.event.berat',
    descKey: 'islamic.event.berat.desc',
    month: 8,
    day: 15,
  },
  {
    id: 'ramadan-start',
    kind: 'day',
    nameKey: 'islamic.event.ramadanStart',
    descKey: 'islamic.event.ramadanStart.desc',
    month: 9,
    day: 1,
  },
  {
    id: 'ali-martyrdom',
    kind: 'day',
    nameKey: 'islamic.event.aliMartyrdom',
    descKey: 'islamic.event.aliMartyrdom.desc',
    month: 9,
    day: 21,
  },
  {
    id: 'kadir',
    kind: 'night',
    nameKey: 'islamic.event.kadir',
    descKey: 'islamic.event.kadir.desc',
    month: 9,
    day: 27,
  },
  {
    id: 'ramadan-arefe',
    kind: 'dynamic',
    nameKey: 'islamic.event.ramadanArefe',
    descKey: 'islamic.event.ramadanArefe.desc',
    dynamicCheck: (hijri, next) =>
      hijri.month === 9 && next != null && next.month === 10 && next.day === 1,
  },
  {
    id: 'eid-fitr',
    kind: 'range',
    nameKey: 'islamic.event.eidFitr',
    descKey: 'islamic.event.eidFitr.desc',
    month: 10,
    fromDay: 1,
    toDay: 3,
  },
  {
    id: 'muharrem-matemi',
    kind: 'range',
    nameKey: 'islamic.event.muharremMatemi',
    descKey: 'islamic.event.muharremMatemi.desc',
    month: 1,
    fromDay: 1,
    toDay: 12,
  },
  {
    id: 'hijri-new-year',
    kind: 'day',
    nameKey: 'islamic.event.hijriNewYear',
    descKey: 'islamic.event.hijriNewYear.desc',
    month: 1,
    day: 1,
  },
  {
    id: 'asure',
    kind: 'day',
    nameKey: 'islamic.event.asure',
    descKey: 'islamic.event.asure.desc',
    month: 1,
    day: 10,
  },
  {
    id: 'mevlid',
    kind: 'night',
    nameKey: 'islamic.event.mevlid',
    descKey: 'islamic.event.mevlid.desc',
    month: 3,
    day: 12,
  },
  {
    id: 'kurban-arefe',
    kind: 'day',
    nameKey: 'islamic.event.kurbanArefe',
    descKey: 'islamic.event.kurbanArefe.desc',
    month: 12,
    day: 9,
  },
  {
    id: 'gadir-hum',
    kind: 'day',
    nameKey: 'islamic.event.gadirHum',
    descKey: 'islamic.event.gadirHum.desc',
    month: 12,
    day: 18,
  },
  {
    id: 'mubehale',
    kind: 'day',
    nameKey: 'islamic.event.mubehale',
    descKey: 'islamic.event.mubehale.desc',
    month: 12,
    day: 24,
  },
  {
    id: 'eid-adha',
    kind: 'range',
    nameKey: 'islamic.event.eidAdha',
    descKey: 'islamic.event.eidAdha.desc',
    month: 12,
    fromDay: 10,
    toDay: 13,
  },
] as const;

/**
 * Hijri calendar support, computed locally from the device clock.
 *
 * The Um al-Qura calendar is the observed civil Hijri calendar of Saudi Arabia.
 * It is only one regional determination among several; local moon-sighting
 * announcements elsewhere may differ by a day. This is surfaced in the UI.
 */
export type HijriSupport =
  | { available: true; calendar: 'islamic-umalqura' | 'islamic-civil' }
  | { available: false };

export function getHijriSupport(): HijriSupport {
  try {
    const probe = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric', month: 'numeric', year: 'numeric',
    });
    const resolved = probe.resolvedOptions().calendar;
    if (resolved === 'islamic-umalqura') {
      return { available: true, calendar: 'islamic-umalqura' };
    }
    const civil = new Intl.DateTimeFormat('en-u-ca-islamic-civil', {
      day: 'numeric', month: 'numeric', year: 'numeric',
    });
    if (civil.resolvedOptions().calendar === 'islamic-civil') {
      return { available: true, calendar: 'islamic-civil' };
    }
    return { available: false };
  } catch {
    return { available: false };
  }
}

const HIJRI_CALENDAR_ID = (): 'islamic-umalqura' | 'islamic-civil' => {
  const support = getHijriSupport();
  return support.available ? support.calendar : 'islamic-umalqura';
};

// Latin (western) digits so numeric parts can be compared programmatically,
// regardless of the device's default numbering system.
function makeHijriPartsFormatter(calendar: 'islamic-umalqura' | 'islamic-civil') {
  return new Intl.DateTimeFormat('en-u-ca-' + calendar + '-nu-latn', {
    day: 'numeric', month: 'numeric', year: 'numeric',
  });
}

export function toHijriDate(date: Date, calendar?: 'islamic-umalqura' | 'islamic-civil'): HijriDate | null {
  const cal = calendar ?? HIJRI_CALENDAR_ID();
  try {
    const formatter = makeHijriPartsFormatter(cal);
    const parts = formatter.formatToParts(date);
    const read = (type: string): number | null => {
      const found = parts.find((p) => p.type === type);
      if (!found) return null;
      const n = Number.parseInt(found.value, 10);
      return Number.isNaN(n) ? null : n;
    };
    const day = read('day');
    const month = read('month');
    const year = read('year');
    if (day == null || month == null || year == null) return null;
    if (month < 1 || month > 12 || day < 1 || day > 30) return null;
    return { year, month: month as HijriMonthNumber, day };
  } catch {
    return null;
  }
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function firstFridayOnOrAfter(date: Date): Date | null {
  const probe = new Date(date.getTime());
  for (let i = 0; i < 7; i += 1) {
    if (probe.getDay() === 5) return probe;
    probe.setDate(probe.getDate() + 1);
  }
  return null;
}

export type MatchedIslamicEvent = {
  event: IslamicEvent;
  /** How the matched Hijri date relates to today's civil date. */
  relation: 'today-day' | 'tonight-evening';
};

/**
 * All Islamic special days matching the given civil date.
 *
 * - 'day' / 'range' events match when today's Hijri date falls on the event.
 * - 'night' events match on the civil date whose EVENING the Hijri night
 *   begins (e.g. Kadir Gecesi is observed the evening before 27 Ramadan, so
 *   the event appears on 26 Ramadan's civil date).
 * - 'weekday' events match on the evening preceding the first Friday of the
 *   named Hijri month (Regaib Kandili).
 * - 'dynamic' events use their dynamicCheck against today's and the next
 *   civil date's Hijri dates (Ramazan Bayramı Arefesi = last day of Ramadan,
 *   never hardcoded as day 29).
 */
export function getMatchingIslamicEvents(
  civilDate: Date,
  calendar?: 'islamic-umalqura' | 'islamic-civil',
): MatchedIslamicEvent[] {
  const today = toHijriDate(civilDate, calendar);
  if (!today) return [];
  const tomorrow = toHijriDate(addDays(civilDate, 1), calendar);

  const matches: MatchedIslamicEvent[] = [];
  for (const event of ISLAMIC_EVENTS) {
    switch (event.kind) {
      case 'day': {
        if (today.month === event.month && today.day === event.day) {
          matches.push({ event, relation: 'today-day' });
        }
        break;
      }
      case 'range': {
        if (
          today.month === event.month &&
          event.fromDay != null && event.toDay != null &&
          today.day >= event.fromDay && today.day <= event.toDay
        ) {
          matches.push({ event, relation: 'today-day' });
        }
        break;
      }
      case 'night': {
        if (
          tomorrow != null &&
          tomorrow.month === event.month && tomorrow.day === event.day
        ) {
          matches.push({ event, relation: 'tonight-evening' });
        }
        break;
      }
      case 'weekday': {
        if (event.weekdayMonth == null) break;
        // Find the first Friday of the Hijri month: scan up to 45 civil days
        // forward for the first Hijri day 1 of that month, then the next
        // Friday on or after it.
        const probe = new Date(civilDate.getTime());
        let monthStart: Date | null = null;
        for (let i = 0; i < 45; i += 1) {
          const h = toHijriDate(probe, calendar);
          if (h && h.month === event.weekdayMonth && h.day === 1) {
            monthStart = probe;
            break;
          }
          probe.setDate(probe.getDate() + 1);
        }
        if (!monthStart) break;
        const friday = firstFridayOnOrAfter(monthStart);
        if (!friday) break;
        const regaibEvening = addDays(friday, -1);
        if (sameCivilDay(civilDate, regaibEvening)) {
          matches.push({ event, relation: 'tonight-evening' });
        }
        break;
      }
      case 'dynamic': {
        if (event.dynamicCheck && event.dynamicCheck(today, tomorrow)) {
          matches.push({ event, relation: 'today-day' });
        }
        break;
      }
    }
  }
  return matches;
}

function sameCivilDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Human-readable identifier of the Hijri calculation method actually in use. */
export function hijriMethodLabel(support: HijriSupport): string {
  if (!support.available) return 'unavailable';
  return support.calendar === 'islamic-umalqura'
    ? 'Um al-Qura (Saudi civil)'
    : 'Islamic civil (tabular)';
}
