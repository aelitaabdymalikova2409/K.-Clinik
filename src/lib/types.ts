export type AppointmentStatus = 'new' | 'confirmed' | 'completed' | 'cancelled_client' | 'cancelled_admin' | 'no_show';

export const ACTIVE_STATUSES: AppointmentStatus[] = ['new', 'confirmed'];
export const ALL_STATUSES: AppointmentStatus[] = ['new', 'confirmed', 'completed', 'cancelled_client', 'cancelled_admin', 'no_show'];

export interface Doctor {
  id: string;
  slug: string;
  first_name_ru: string;
  first_name_ky: string;
  last_name_ru: string;
  last_name_ky: string;
  specialization_ru: string;
  specialization_ky: string;
  experience_ru: string;
  experience_ky: string;
  education_ru: string;
  education_ky: string;
  photo_url: string;
  phone: string;
  is_active: boolean;
  sort_order: number;
}

export interface Service {
  id: string;
  slug: string;
  icon: string;
  name_ru: string;
  name_ky: string;
  description_ru: string;
  description_ky: string;
  price_from: number | null;
  price_note_ru: string;
  price_note_ky: string;
  image_url: string;
  is_active: boolean;
  sort_order: number;
}

export interface Schedule {
  doctor_id: string;
  weekday: number; // 0 = воскресенье
  is_working: boolean;
  start_time: string;
  end_time: string;
  break_start: string | null;
  break_end: string | null;
  slot_minutes: number;
}

export interface DayOff {
  id: string;
  doctor_id: string;
  day: string;
  note: string;
}

export interface PriceItem {
  id: string;
  slug: string;
  category_ru: string;
  category_ky: string;
  category_order: number;
  name_ru: string;
  name_ky: string;
  price_from: number | null;
  price_to: number | null;
  note_ru: string;
  note_ky: string;
  is_active: boolean;
  sort_order: number;
}

export interface Review {
  id: string;
  author_name: string;
  rating: number;
  body: string;
  is_published: boolean;
  created_at: string;
}

export interface Appointment {
  id: string;
  code: string;
  patient_name: string;
  patient_phone: string;
  service_id: string | null;
  doctor_id: string;
  appt_date: string;
  appt_time: string;
  status: AppointmentStatus;
  lang: string;
  admin_note: string;
  created_at: string;
  cancelled_at: string | null;
}

export interface MyAppointment {
  code: string;
  patient_name: string;
  service_name_ru: string | null;
  service_name_ky: string | null;
  doctor_name_ru: string;
  doctor_name_ky: string;
  appt_date: string;
  appt_time: string;
  status: AppointmentStatus;
  can_cancel: boolean;
}

export type Settings = Record<string, string>;

export interface BookingResult {
  code: string;
  token: string;
}
