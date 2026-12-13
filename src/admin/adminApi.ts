// Слой данных админ-панели. Доступ защищён RLS: работает только для пользователей из таблицы admins.
import type { Session } from '@supabase/supabase-js';
import { db, isConfigured } from '../lib/supabase';
import type { Appointment, AppointmentStatus, DayOff, Doctor, PriceItem, Review, Schedule, Service, Settings } from '../lib/types';

export { isConfigured };
export type { Session };

/* ---------- Авторизация ---------- */
export async function getSession(): Promise<Session | null> {
  const { data } = await db().auth.getSession();
  return data.session;
}

export function onAuthChange(cb: (s: Session | null) => void): () => void {
  const { data } = db().auth.onAuthStateChange((_e, s) => cb(s));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut() {
  await db().auth.signOut();
}

export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await db().rpc('is_admin');
  if (error) throw error;
  return Boolean(data);
}

/* ---------- Записи ---------- */
export async function listAppointments(): Promise<Appointment[]> {
  const { data, error } = await db()
    .from('appointments')
    .select(
      'id,code,patient_name,patient_phone,service_id,doctor_id,appt_date,appt_time,status,lang,admin_note,created_at,cancelled_at',
    )
    .order('appt_date', { ascending: false })
    .order('appt_time', { ascending: false })
    .limit(5000);
  if (error) throw error;
  return ((data ?? []) as Appointment[]).map((a) => ({ ...a, appt_time: a.appt_time.slice(0, 5) }));
}

export async function updateAppointment(id: string, patch: { status?: AppointmentStatus; admin_note?: string }) {
  const body: Record<string, unknown> = { ...patch };
  if (patch.status === 'cancelled_admin' || patch.status === 'cancelled_client') body.cancelled_at = new Date().toISOString();
  const { error } = await db().from('appointments').update(body).eq('id', id);
  if (error) throw error;
}

/** Подписка на изменения записей в реальном времени. */
export function subscribeAppointments(onChange: (event: 'INSERT' | 'UPDATE' | 'DELETE') => void): () => void {
  const channel = db()
    .channel('admin-appointments')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, (payload) =>
      onChange(payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE'),
    )
    .subscribe();
  return () => {
    db().removeChannel(channel);
  };
}

/* ---------- Врачи ---------- */
export async function listDoctors(): Promise<Doctor[]> {
  const { data, error } = await db().from('doctors').select('*').order('sort_order');
  if (error) throw error;
  return (data ?? []) as Doctor[];
}

export async function saveDoctor(d: Partial<Doctor>): Promise<Doctor> {
  const { data, error } = await db().from('doctors').upsert(d).select().single();
  if (error) throw error;
  const doc = data as Doctor;
  // Новому врачу создаём шаблон расписания (Пн–Сб)
  if (!d.id) {
    const rows = Array.from({ length: 7 }, (_, wd) => ({
      doctor_id: doc.id,
      weekday: wd,
      is_working: wd !== 0,
      start_time: '09:00',
      end_time: '18:00',
      break_start: '13:00',
      break_end: '14:00',
      slot_minutes: 60,
    }));
    await db().from('doctor_schedules').upsert(rows);
  }
  return doc;
}

/* ---------- Расписание ---------- */
export async function listSchedules(doctorId: string): Promise<Schedule[]> {
  const { data, error } = await db().from('doctor_schedules').select('*').eq('doctor_id', doctorId).order('weekday');
  if (error) throw error;
  return (data ?? []) as Schedule[];
}

export async function saveSchedules(rows: Schedule[]) {
  const { error } = await db().from('doctor_schedules').upsert(rows);
  if (error) throw error;
}

export async function listDaysOff(doctorId: string): Promise<DayOff[]> {
  const { data, error } = await db().from('doctor_days_off').select('*').eq('doctor_id', doctorId).order('day');
  if (error) throw error;
  return (data ?? []) as DayOff[];
}

export async function addDayOff(doctorId: string, day: string, note: string) {
  const { error } = await db().from('doctor_days_off').upsert({ doctor_id: doctorId, day, note }, { onConflict: 'doctor_id,day' });
  if (error) throw error;
}

export async function deleteDayOff(id: string) {
  const { error } = await db().from('doctor_days_off').delete().eq('id', id);
  if (error) throw error;
}

/* ---------- Услуги ---------- */
export async function listServices(): Promise<Service[]> {
  const { data, error } = await db().from('services').select('*').order('sort_order');
  if (error) throw error;
  return (data ?? []) as Service[];
}

export async function saveService(s: Partial<Service>) {
  const { error } = await db().from('services').upsert(s);
  if (error) throw error;
}

export async function deleteService(id: string) {
  const { error } = await db().from('services').delete().eq('id', id);
  if (error) throw error;
}

/* ---------- Прайс-лист ---------- */
export async function listPriceItems(): Promise<PriceItem[]> {
  const { data, error } = await db().from('price_items').select('*').order('category_order').order('sort_order');
  if (error) throw error;
  return (data ?? []) as PriceItem[];
}

export async function savePriceItem(p: Partial<PriceItem>) {
  const { error } = await db().from('price_items').upsert(p);
  if (error) throw error;
}

export async function deletePriceItem(id: string) {
  const { error } = await db().from('price_items').delete().eq('id', id);
  if (error) throw error;
}

/* ---------- Отзывы ---------- */
export async function listAllReviews(): Promise<Review[]> {
  const { data, error } = await db().from('reviews').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Review[];
}

export async function setReviewPublished(id: string, is_published: boolean) {
  const { error } = await db().from('reviews').update({ is_published }).eq('id', id);
  if (error) throw error;
}

export async function deleteReview(id: string) {
  const { error } = await db().from('reviews').delete().eq('id', id);
  if (error) throw error;
}

/* ---------- Настройки ---------- */
export async function getSettings(): Promise<Settings> {
  const { data, error } = await db().from('clinic_settings').select('key,value');
  if (error) throw error;
  const out: Settings = {};
  for (const r of data ?? []) out[r.key as string] = r.value as string;
  return out;
}

export async function saveSettings(s: Settings) {
  const rows = Object.entries(s).map(([key, value]) => ({ key, value }));
  const { error } = await db().from('clinic_settings').upsert(rows);
  if (error) throw error;
}
