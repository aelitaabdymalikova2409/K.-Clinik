// Ссылки на записи, сделанные с этого устройства (для страницы «Моя запись»).
const KEY = 'kclinic-bookings';

export interface SavedBooking {
  code: string;
  token: string;
  date: string;
  time: string;
}

export function loadSavedBookings(): SavedBooking[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedBooking[]) : [];
    return Array.isArray(list) ? list.filter((b) => /^[0-9a-f]{48}$/.test(b.token)) : [];
  } catch {
    return [];
  }
}

export function saveBooking(b: SavedBooking) {
  try {
    const list = loadSavedBookings().filter((x) => x.token !== b.token);
    list.unshift(b);
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
  } catch {
    /* ignore */
  }
}

export function siteUrl(): string {
  const env = import.meta.env.VITE_SITE_URL as string | undefined;
  return (env && env.startsWith('http') ? env : window.location.origin).replace(/\/$/, '');
}

export function manageUrl(token: string): string {
  return `${siteUrl()}/my-booking?t=${token}`;
}

/** Достаёт токен из вставленной ссылки или из «голого» токена. */
export function extractToken(input: string): string | null {
  const m = input.trim().match(/[0-9a-f]{48}/i);
  return m ? m[0].toLowerCase() : null;
}
