const pad = (n: number) => String(n).padStart(2, '0');

/** Дата в формате YYYY-MM-DD (по локальным полям объекта Date). */
export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Сегодняшняя дата по времени клиники (Бишкек), полночь. */
export function bishkekToday(): Date {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bishkek',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return fromISO(parts);
  } catch {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
}

export function bishkekTodayISO(): string {
  return toISO(bishkekToday());
}
