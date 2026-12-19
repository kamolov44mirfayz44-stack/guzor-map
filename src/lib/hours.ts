import type { DayKey, DaySchedule, OpeningHours, Store, StoreComputedStatus } from '../types';

export const DAY_ORDER: DayKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DAY_LABELS_UZ: Record<DayKey, string> = {
  monday: 'Dushanba',
  tuesday: 'Seshanba',
  wednesday: 'Chorshanba',
  thursday: 'Payshanba',
  friday: 'Juma',
  saturday: 'Shanba',
  sunday: 'Yakshanba',
};

export function createDefaultWeekDays(
  open = '09:00',
  close = '21:00',
  sundayClosed = true,
): Record<DayKey, DaySchedule> {
  return {
    monday: { open, close, closed: false },
    tuesday: { open, close, closed: false },
    wednesday: { open, close, closed: false },
    thursday: { open, close, closed: false },
    friday: { open, close, closed: false },
    saturday: { open, close, closed: false },
    sunday: { open, close, closed: sundayClosed },
  };
}

export function getTashkentNow(nowDate = new Date()): { dayKey: DayKey; minutes: number; timeStr: string } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tashkent',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(nowDate);
  const weekday = (parts.find((p) => p.type === 'weekday')?.value || 'monday').toLowerCase() as DayKey;
  let hour = Number(parts.find((p) => p.type === 'hour')?.value || '0');
  if (hour === 24) hour = 0;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value || '0');
  const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return {
    dayKey: DAY_ORDER.includes(weekday) ? weekday : 'monday',
    minutes: hour * 60 + minute,
    timeStr,
  };
}

function parseTimeToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function computeStoreStatus(
  store: Store,
  hours?: OpeningHours | null,
  nowDate = new Date(),
): StoreComputedStatus {
  if (store.verificationStatus === 'pending_review' || store.status === 'pending') {
    return {
      code: 'pending_review',
      label: "MA'LUMOT TEKSHIRILMOQDA",
      detail: 'Administrator tasdiqlashi kutilmoqda',
    };
  }

  if (store.manualStatus === 'temporarily_closed') {
    return {
      code: 'closed',
      label: 'YOPIQ',
      detail: 'Vaqtinchalik yopilgan',
    };
  }

  if (store.manualStatus === 'always_open' || hours?.is24_7) {
    return {
      code: 'open',
      label: 'HOZIR OCHIQ',
      detail: '24/7 uzluksiz ishlaydi',
    };
  }

  if (!hours || hours.isUnknown) {
    return {
      code: 'unknown',
      label: "ISH VAQTI MA'LUM EMAS",
      detail: 'Ish jadvali kiritilmagan',
    };
  }

  const { dayKey, minutes } = getTashkentNow(nowDate);
  const todaySchedule = hours.days?.[dayKey];

  if (!todaySchedule || todaySchedule.closed) {
    return {
      code: 'closed',
      label: 'YOPIQ',
      detail: `${DAY_LABELS_UZ[dayKey]} — dam olish kuni`,
    };
  }

  const openMin = parseTimeToMinutes(todaySchedule.open);
  const closeMin = parseTimeToMinutes(todaySchedule.close);

  if (openMin === null || closeMin === null) {
    return {
      code: 'unknown',
      label: "ISH VAQTI MA'LUM EMAS",
      detail: 'Ish vaqti formati aniq emas',
    };
  }

  // Check lunch break
  if (hours.lunchBreakStart && hours.lunchBreakEnd) {
    const lbStart = parseTimeToMinutes(hours.lunchBreakStart);
    const lbEnd = parseTimeToMinutes(hours.lunchBreakEnd);
    if (lbStart !== null && lbEnd !== null && lbEnd > lbStart) {
      if (minutes >= lbStart && minutes < lbEnd) {
        return {
          code: 'closed',
          label: 'YOPIQ',
          detail: `Tushlik tanaffusi (${hours.lunchBreakStart}–${hours.lunchBreakEnd})`,
        };
      }
    }
  }

  let isOpen = false;
  if (closeMin > openMin) {
    isOpen = minutes >= openMin && minutes < closeMin;
  } else if (closeMin < openMin) {
    // Overnight schedule e.g. 18:00 - 02:00
    isOpen = minutes >= openMin || minutes < closeMin;
  } else {
    isOpen = true;
  }

  if (isOpen) {
    return {
      code: 'open',
      label: 'HOZIR OCHIQ',
      detail: `Bugun ${todaySchedule.open}–${todaySchedule.close}`,
    };
  }

  return {
    code: 'closed',
    label: 'YOPIQ',
    detail: `Ish vaqti: ${todaySchedule.open}–${todaySchedule.close}`,
  };
}

export function formatTodayHoursSummary(store: Store, hours?: OpeningHours | null): string {
  if (store.manualStatus === 'always_open' || hours?.is24_7) {
    return '24/7 ochiq';
  }
  if (store.manualStatus === 'temporarily_closed') {
    return 'Vaqtinchalik yopilgan';
  }
  if (!hours || hours.isUnknown) {
    return "Ish vaqti ma'lum emas";
  }
  const { dayKey } = getTashkentNow();
  const today = hours.days?.[dayKey];
  if (!today) return "Ish vaqti ma'lum emas";
  if (today.closed) return `${DAY_LABELS_UZ[dayKey]}: dam olish`;
  const lunch =
    hours.lunchBreakStart && hours.lunchBreakEnd
      ? ` (tushlik ${hours.lunchBreakStart}–${hours.lunchBreakEnd})`
      : '';
  return `${today.open}–${today.close}${lunch}`;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
