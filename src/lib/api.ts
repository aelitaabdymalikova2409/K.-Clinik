// Публичный слой данных сайта. Все обращения к Supabase для посетителей — здесь.
import { db, isConfigured } from './supabase';
import type { BookingResult, DayOff, Doctor, MyAppointment, PriceItem, Review, Schedule, Service, Settings } from './types';

export { isConfigured };

const toHHMM = (t: string) => t.slice(0, 5);

export async function fetchServices(): Promise<Service[]> {
  const { data, error } = await db().from('services').select('*').eq('is_active', true).order('sort_order');
  if (error) throw error;
  return (data ?? []) as Service[];
}

export async function fetchDoctors(): Promise<Doctor[]> {
  const { data, error } = await db().from('doctors').select('*').eq('is_active', true).order('sort_order');
  if (error) throw error;
  return (data ?? []) as Doctor[];
}

export async function fetchPriceList(): Promise<PriceItem[]> {
  const { data, error } = await db()
    .from('price_items')
    .select('*')
    .eq('is_active', true)
    .order('category_order')
    .order('sort_order');
  if (error) throw error;
  return (data ?? []) as PriceItem[];
}

export async function fetchSettings(): Promise<Settings> {
  const { data, error } = await db().from('clinic_settings').select('key,value');
  if (error) throw error;
  const out: Settings = {};
  for (const row of data ?? []) out[row.key as string] = row.value as string;
  return out;
}

export async function fetchDoctorCalendar(doctorId: string): Promise<{ schedules: Schedule[]; daysOff: DayOff[] }> {
  const [s, d] = await Promise.all([
    db().from('doctor_schedules').select('*').eq('doctor_id', doctorId),
    db().from('doctor_days_off').select('*').eq('doctor_id', doctorId),
  ]);
  if (s.error) throw s.error;
  if (d.error) throw d.error;
  return { schedules: (s.data ?? []) as Schedule[], daysOff: (d.data ?? []) as DayOff[] };
}

export async function fetchSlots(doctorId: string, date: string): Promise<string[]> {
  const { data, error } = await db().rpc('get_available_slots', { p_doctor: doctorId, p_date: date });
  if (error) throw error;
  return ((data ?? []) as { slot: string }[]).map((r) => toHHMM(r.slot));
}

export async function bookAppointment(input: {
  serviceId: string;
  doctorId: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  lang: string;
}): Promise<BookingResult> {
  const { data, error } = await db().rpc('book_appointment', {
    p_service: input.serviceId,
    p_doctor: input.doctorId,
    p_date: input.date,
    p_time: input.time,
    p_name: input.name,
    p_phone: input.phone,
    p_lang: input.lang,
  });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as BookingResult | undefined;
  if (!row) throw new Error('UNKNOWN');
  return row;
}

export async function getMyAppointment(token: string): Promise<MyAppointment | null> {
  const { data, error } = await db().rpc('get_my_appointment', { p_token: token });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as MyAppointment | undefined;
  return row ? { ...row, appt_time: toHHMM(row.appt_time) } : null;
}

export async function cancelMyAppointment(token: string): Promise<void> {
  const { error } = await db().rpc('cancel_my_appointment', { p_token: token });
  if (error) throw error;
}

export async function fetchReviews(): Promise<Review[]> {
  const { data, error } = await db()
    .from('reviews')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? []) as Review[];
}

export async function submitReview(name: string, rating: number, body: string): Promise<void> {
  const { error } = await db().rpc('submit_review', { p_name: name, p_rating: rating, p_body: body });
  if (error) throw error;
}
