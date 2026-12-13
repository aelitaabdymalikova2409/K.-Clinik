import { useEffect, useState, type FormEvent } from 'react';
import { Icon, SERVICE_ICONS } from '../components/Icon';
import { ErrorState, Loading, Modal, Stars } from '../components/ui';
import { useI18n } from '../i18n';
import { bishkekTodayISO } from '../lib/dates';
import { useAsync } from '../lib/hooks';
import type { DayOff, Doctor, PriceItem, Schedule, Service, Settings } from '../lib/types';
import { useAdmin } from './AdminApp';
import {
  addDayOff,
  deleteDayOff,
  deleteReview,
  deletePriceItem,
  deleteService,
  getSettings,
  listAllReviews,
  listDaysOff,
  listPriceItems,
  listSchedules,
  saveDoctor,
  savePriceItem,
  saveSchedules,
  saveService,
  saveSettings,
  setReviewPublished,
} from './adminApi';

function SavedNote({ show }: { show: boolean }) {
  const { t } = useI18n();
  if (!show) return null;
  return (
    <span className="alert alert--success" style={{ padding: '8px 14px', display: 'inline-flex' }}>
      <Icon name="check" size={16} />
      {t.common.saved}
    </span>
  );
}

function useFlash(): [boolean, () => void] {
  const [v, setV] = useState(false);
  return [
    v,
    () => {
      setV(true);
      window.setTimeout(() => setV(false), 2500);
    },
  ];
}

/** Поле с двумя языками рядом */
function BiField({
  label,
  ru,
  ky,
  onRu,
  onKy,
  textarea,
  required,
}: {
  label: string;
  ru: string;
  ky: string;
  onRu: (v: string) => void;
  onKy: (v: string) => void;
  textarea?: boolean;
  required?: boolean;
}) {
  const Tag = textarea ? 'textarea' : 'input';
  return (
    <div className="lang-tabs">
      <div className="field">
        <label>
          {label}
          <span className="lang-tag">RU</span>
        </label>
        <Tag className={textarea ? 'textarea' : 'input'} value={ru} required={required} onChange={(e) => onRu(e.target.value)} />
      </div>
      <div className="field">
        <label>
          {label}
          <span className="lang-tag">KG</span>
        </label>
        <Tag className={textarea ? 'textarea' : 'input'} value={ky} required={required} onChange={(e) => onKy(e.target.value)} />
      </div>
    </div>
  );
}

/* =====================================================================
   Врачи
   ===================================================================== */
const EMPTY_DOCTOR: Partial<Doctor> = {
  slug: '',
  first_name_ru: '',
  first_name_ky: '',
  last_name_ru: '',
  last_name_ky: '',
  specialization_ru: '',
  specialization_ky: '',
  experience_ru: '',
  experience_ky: '',
  education_ru: '',
  education_ky: '',
  photo_url: '',
  phone: '',
  is_active: true,
  sort_order: 10,
};

export function DoctorsView() {
  const { t, pick } = useI18n();
  const { doctors, loading, reloadCatalog } = useAdmin();
  const [edit, setEdit] = useState<Partial<Doctor> | null>(null);

  if (loading) return <Loading />;
  return (
    <>
      <div className="toolbar">
        <button className="btn btn--sm" onClick={() => setEdit({ ...EMPTY_DOCTOR })}>
          <Icon name="plus" size={16} />
          {t.admin.doctors.add}
        </button>
      </div>
      <div className="grid grid--2">
        {doctors.map((d) => (
          <div key={d.id} className="panel" style={{ marginTop: 0, display: 'flex', gap: 16, alignItems: 'center' }}>
            <span className="avatar" style={{ width: 64, height: 64, overflow: 'hidden' }}>
              {d.photo_url ? <img src={d.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="user" />}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>
                {t.common.doctorPrefix} {pick(d.first_name_ru, d.first_name_ky)} {pick(d.last_name_ru, d.last_name_ky)}
              </strong>
              <div className="muted" style={{ fontSize: 14 }}>
                {pick(d.specialization_ru, d.specialization_ky) || t.common.fillLater}
              </div>
              {!d.is_active && <span className="badge badge--no_show">{t.admin.doctors.active}: {t.common.no}</span>}
            </div>
            <button className="btn btn--ghost btn--sm" onClick={() => setEdit(d)}>
              {t.common.edit}
            </button>
          </div>
        ))}
      </div>
      {edit && (
        <DoctorForm
          initial={edit}
          onClose={() => setEdit(null)}
          onSaved={async () => {
            await reloadCatalog();
            setEdit(null);
          }}
        />
      )}
    </>
  );
}

function DoctorForm({ initial, onClose, onSaved }: { initial: Partial<Doctor>; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [d, setD] = useState<Partial<Doctor>>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof Doctor) => (v: string | boolean | number) => setD((p) => ({ ...p, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const slug = (d.slug || d.first_name_ru || 'doctor')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      await saveDoctor({ ...d, slug: slug || `doctor-${Date.now()}` });
      onSaved();
    } catch (ex) {
      setErr((ex as { message?: string }).message ?? t.common.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open wide onClose={onClose} labelledBy="doc-title">
      <form className="form-grid" onSubmit={submit}>
        <h3 id="doc-title">{d.id ? t.common.edit : t.admin.doctors.add}</h3>
        <BiField label={t.admin.doctors.firstName} ru={d.first_name_ru ?? ''} ky={d.first_name_ky ?? ''} onRu={set('first_name_ru')} onKy={set('first_name_ky')} required />
        <BiField label={t.admin.doctors.lastName} ru={d.last_name_ru ?? ''} ky={d.last_name_ky ?? ''} onRu={set('last_name_ru')} onKy={set('last_name_ky')} />
        <BiField
          label={t.admin.doctors.specialization}
          ru={d.specialization_ru ?? ''}
          ky={d.specialization_ky ?? ''}
          onRu={set('specialization_ru')}
          onKy={set('specialization_ky')}
        />
        <BiField label={t.admin.doctors.experience} ru={d.experience_ru ?? ''} ky={d.experience_ky ?? ''} onRu={set('experience_ru')} onKy={set('experience_ky')} />
        <BiField label={t.admin.doctors.education} ru={d.education_ru ?? ''} ky={d.education_ky ?? ''} onRu={set('education_ru')} onKy={set('education_ky')} textarea />
        <div className="field">
          <label htmlFor="doc-photo">{t.admin.doctors.photo}</label>
          <input id="doc-photo" className="input" placeholder="https://… или /images/doctors/имя.jpg" value={d.photo_url ?? ''} onChange={(e) => set('photo_url')(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="doc-phone">{t.admin.doctors.phone}</label>
          <input id="doc-phone" className="input" type="tel" placeholder="+996 ___ ___ ___" value={d.phone ?? ''} onChange={(e) => set('phone')(e.target.value)} />
        </div>
        <div className="lang-tabs">
          <div className="field">
            <label htmlFor="doc-order">{t.admin.doctors.order}</label>
            <input id="doc-order" className="input" type="number" value={d.sort_order ?? 0} onChange={(e) => set('sort_order')(Number(e.target.value))} />
          </div>
          <label className="checkbox" style={{ alignSelf: 'end', paddingBottom: 14 }}>
            <input type="checkbox" checked={d.is_active ?? true} onChange={(e) => set('is_active')(e.target.checked)} />
            {t.admin.doctors.active}
          </label>
        </div>
        {err && <div className="alert alert--error">{err}</div>}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button className="btn" disabled={busy}>
            {t.common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* =====================================================================
   Расписание
   ===================================================================== */
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Пн … Вс

export function ScheduleView() {
  const { t } = useI18n();
  const { doctors, loading, doctorLabel } = useAdmin();
  const [doctorId, setDoctorId] = useState<string>('');

  useEffect(() => {
    if (!doctorId && doctors[0]) setDoctorId(doctors[0].id);
  }, [doctors, doctorId]);

  if (loading) return <Loading />;
  return (
    <>
      <div className="toolbar">
        <div className="tabs">
          {doctors.map((d) => (
            <button key={d.id} className={doctorId === d.id ? 'is-active' : ''} onClick={() => setDoctorId(d.id)}>
              {doctorLabel(d.id)}
            </button>
          ))}
        </div>
      </div>
      {doctorId && (
        <>
          <WeekSchedule key={`w-${doctorId}`} doctorId={doctorId} />
          <DaysOff key={`o-${doctorId}`} doctorId={doctorId} />
        </>
      )}
      {!doctors.length && <div className="panel state">—</div>}
    </>
  );
}

function WeekSchedule({ doctorId }: { doctorId: string }) {
  const { t } = useI18n();
  const { data, loading, error, reload } = useAsync(() => listSchedules(doctorId), [doctorId]);
  const [rows, setRows] = useState<Schedule[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, flash] = useFlash();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    const full = Array.from({ length: 7 }, (_, wd) => {
      const r = data.find((x) => x.weekday === wd);
      return (
        r ?? {
          doctor_id: doctorId,
          weekday: wd,
          is_working: false,
          start_time: '09:00',
          end_time: '18:00',
          break_start: null,
          break_end: null,
          slot_minutes: 60,
        }
      );
    });
    setRows(full.map((r) => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5), break_start: r.break_start?.slice(0, 5) ?? null, break_end: r.break_end?.slice(0, 5) ?? null })));
  }, [data, doctorId]);

  if (loading) return <Loading />;
  if (error) return <ErrorState onRetry={reload} />;

  const upd = (wd: number, patch: Partial<Schedule>) => setRows((rs) => rs.map((r) => (r.weekday === wd ? { ...r, ...patch } : r)));

  const save = async () => {
    setErr(null);
    for (const r of rows) {
      if (r.is_working && r.end_time <= r.start_time) return setErr(`${t.admin.schedule.weekdaysFull[r.weekday]}: ${t.admin.schedule.end} > ${t.admin.schedule.start}`);
      if ((r.break_start && !r.break_end) || (!r.break_start && r.break_end))
        return setErr(`${t.admin.schedule.weekdaysFull[r.weekday]}: ${t.admin.schedule.breakStart} / ${t.admin.schedule.breakEnd}`);
    }
    setBusy(true);
    try {
      await saveSchedules(rows.map((r) => ({ ...r, break_start: r.break_start || null, break_end: r.break_end || null })));
      flash();
    } catch (ex) {
      setErr((ex as { message?: string }).message ?? t.common.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <div className="sched-row sched-head">
        <span />
        <span>{t.admin.schedule.working}</span>
        <span>{t.admin.schedule.start}</span>
        <span>{t.admin.schedule.end}</span>
        <span>{t.admin.schedule.breakStart}</span>
        <span>{t.admin.schedule.breakEnd}</span>
        <span>{t.admin.schedule.slot}</span>
      </div>
      {ORDER.map((wd) => {
        const r = rows.find((x) => x.weekday === wd);
        if (!r) return null;
        return (
          <div key={wd} className={`sched-row ${r.is_working ? '' : 'is-off'}`}>
            <span>{t.admin.schedule.weekdaysFull[wd]}</span>
            <label className="checkbox">
              <input type="checkbox" checked={r.is_working} onChange={(e) => upd(wd, { is_working: e.target.checked })} />
              {r.is_working ? t.common.yes : t.booking.dayOff}
            </label>
            <input type="time" className="input input--sm" value={r.start_time} disabled={!r.is_working} onChange={(e) => upd(wd, { start_time: e.target.value })} aria-label={t.admin.schedule.start} />
            <input type="time" className="input input--sm" value={r.end_time} disabled={!r.is_working} onChange={(e) => upd(wd, { end_time: e.target.value })} aria-label={t.admin.schedule.end} />
            <input type="time" className="input input--sm" value={r.break_start ?? ''} disabled={!r.is_working} onChange={(e) => upd(wd, { break_start: e.target.value || null })} aria-label={t.admin.schedule.breakStart} />
            <input type="time" className="input input--sm" value={r.break_end ?? ''} disabled={!r.is_working} onChange={(e) => upd(wd, { break_end: e.target.value || null })} aria-label={t.admin.schedule.breakEnd} />
            <select className="select select--sm" value={r.slot_minutes} disabled={!r.is_working} onChange={(e) => upd(wd, { slot_minutes: Number(e.target.value) })} aria-label={t.admin.schedule.slot}>
              {[15, 20, 30, 40, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        );
      })}
      {err && (
        <div className="alert alert--error" style={{ marginTop: 14 }}>
          {err}
        </div>
      )}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 18 }}>
        <button className="btn btn--sm" onClick={save} disabled={busy}>
          {t.common.save}
        </button>
        <SavedNote show={saved} />
      </div>
    </div>
  );
}

function DaysOff({ doctorId }: { doctorId: string }) {
  const { t, formatDate } = useI18n();
  const { data, loading, reload } = useAsync(() => listDaysOff(doctorId), [doctorId]);
  const [day, setDay] = useState('');
  const [note, setNote] = useState('');

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!day) return;
    try {
      await addDayOff(doctorId, day, note);
      setDay('');
      setNote('');
      reload();
    } catch {
      alert(t.common.error);
    }
  };
  const remove = async (d: DayOff) => {
    await deleteDayOff(d.id);
    reload();
  };

  const upcoming = (data ?? []).filter((d) => d.day >= bishkekTodayISO());

  return (
    <div className="panel">
      <h3>{t.admin.schedule.daysOff}</h3>
      <form className="toolbar" onSubmit={add}>
        <input type="date" className="input input--sm" value={day} min={bishkekTodayISO()} onChange={(e) => setDay(e.target.value)} required />
        <input className="input input--sm" placeholder={t.admin.schedule.note} value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn btn--sm">
          <Icon name="plus" size={16} />
          {t.admin.schedule.addDayOff}
        </button>
      </form>
      {loading ? (
        <Loading />
      ) : upcoming.length === 0 ? (
        <p className="muted">{t.admin.schedule.noDaysOff}</p>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {upcoming.map((d) => (
            <span key={d.id} className="badge badge--new" style={{ padding: '6px 6px 6px 12px' }}>
              <span>{formatDate(d.day, { day: 'numeric', month: 'long', weekday: 'short' })}</span>
              {d.note && <span className="muted"> · {d.note}</span>}
              <button className="link-btn" onClick={() => remove(d)} aria-label={t.common.delete}>
                <Icon name="close" size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   Услуги и цены
   ===================================================================== */
const EMPTY_SERVICE: Partial<Service> = {
  slug: '',
  icon: 'tooth',
  name_ru: '',
  name_ky: '',
  description_ru: '',
  description_ky: '',
  price_from: null,
  price_note_ru: '',
  price_note_ky: '',
  image_url: '',
  is_active: true,
  sort_order: 20,
};

export function ServicesView() {
  const { t, pick, formatPrice } = useI18n();
  const { services, loading, reloadCatalog } = useAdmin();
  const [edit, setEdit] = useState<Partial<Service> | null>(null);

  if (loading) return <Loading />;
  return (
    <>
      <div className="toolbar">
        <button className="btn btn--sm" onClick={() => setEdit({ ...EMPTY_SERVICE })}>
          <Icon name="plus" size={16} />
          {t.admin.services.add}
        </button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th />
              <th>{t.admin.services.name}</th>
              <th>{t.admin.services.price}</th>
              <th>{t.admin.services.active}</th>
              <th>{t.admin.services.order}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.id}>
                <td style={{ width: 48 }}>
                  <span className="choice__icon" style={{ width: 38, height: 38 }}>
                    <Icon name={s.icon} size={18} />
                  </span>
                </td>
                <td>
                  <strong>{pick(s.name_ru, s.name_ky)}</strong>
                </td>
                <td className="nowrap">{formatPrice(s.price_from)}</td>
                <td>{s.is_active ? t.common.yes : t.common.no}</td>
                <td>{s.sort_order}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn btn--xs btn--ghost" onClick={() => setEdit(s)}>
                      {t.common.edit}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <ServiceForm
          initial={edit}
          onClose={() => setEdit(null)}
          onSaved={async () => {
            await reloadCatalog();
            setEdit(null);
          }}
        />
      )}
    </>
  );
}

function ServiceForm({ initial, onClose, onSaved }: { initial: Partial<Service>; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [s, setS] = useState<Partial<Service>>(initial);
  const [price, setPrice] = useState(initial.price_from === null || initial.price_from === undefined ? '' : String(initial.price_from));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof Service) => (v: string | boolean | number | null) => setS((p) => ({ ...p, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const p = price.trim() === '' ? null : Number(price.replace(',', '.'));
      if (p !== null && (Number.isNaN(p) || p < 0)) throw new Error(t.admin.services.price);
      const slug = s.slug || `service-${Date.now()}`;
      await saveService({ ...s, slug, price_from: p });
      onSaved();
    } catch (ex) {
      setErr((ex as { message?: string }).message ?? t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!s.id || !confirm(`${t.common.delete}?`)) return;
    try {
      await deleteService(s.id);
      onSaved();
    } catch {
      setErr(t.common.error);
    }
  };

  return (
    <Modal open wide onClose={onClose} labelledBy="srv-title">
      <form className="form-grid" onSubmit={submit}>
        <h3 id="srv-title">{s.id ? t.common.edit : t.admin.services.add}</h3>
        <BiField label={t.admin.services.name} ru={s.name_ru ?? ''} ky={s.name_ky ?? ''} onRu={set('name_ru')} onKy={set('name_ky')} required />
        <BiField label={t.admin.services.description} ru={s.description_ru ?? ''} ky={s.description_ky ?? ''} onRu={set('description_ru')} onKy={set('description_ky')} textarea />
        <div className="lang-tabs">
          <div className="field">
            <label htmlFor="srv-price">{t.admin.services.price}</label>
            <input id="srv-price" className="input" inputMode="decimal" value={price} placeholder={t.admin.services.priceHint} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div className="field">
            <span className="field__label">{t.admin.services.icon}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SERVICE_ICONS.map((ic) => (
                <button
                  type="button"
                  key={ic}
                  className={`choice ${s.icon === ic ? 'is-selected' : ''}`}
                  style={{ width: 44, height: 44, padding: 0, justifyContent: 'center' }}
                  onClick={() => set('icon')(ic)}
                  aria-label={ic}
                >
                  <Icon name={ic} size={20} />
                </button>
              ))}
            </div>
          </div>
        </div>
        <BiField label={t.admin.services.priceNote} ru={s.price_note_ru ?? ''} ky={s.price_note_ky ?? ''} onRu={set('price_note_ru')} onKy={set('price_note_ky')} />
        <div className="field">
          <label htmlFor="srv-img">{t.admin.services.image}</label>
          <input id="srv-img" className="input" placeholder="https://… или /images/…" value={s.image_url ?? ''} onChange={(e) => set('image_url')(e.target.value)} />
        </div>
        <div className="lang-tabs">
          <div className="field">
            <label htmlFor="srv-order">{t.admin.services.order}</label>
            <input id="srv-order" className="input" type="number" value={s.sort_order ?? 0} onChange={(e) => set('sort_order')(Number(e.target.value))} />
          </div>
          <label className="checkbox" style={{ alignSelf: 'end', paddingBottom: 14 }}>
            <input type="checkbox" checked={s.is_active ?? true} onChange={(e) => set('is_active')(e.target.checked)} />
            {t.admin.services.active}
          </label>
        </div>
        {err && <div className="alert alert--error">{err}</div>}
        <div className="modal__actions">
          {s.id && (
            <button type="button" className="btn btn--ghost" style={{ marginRight: 'auto', color: 'var(--danger)' }} onClick={remove}>
              <Icon name="trash" size={16} />
              {t.common.delete}
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button className="btn" disabled={busy}>
            {t.common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* =====================================================================
   Прайс-лист
   ===================================================================== */
export function PricesView() {
  const { t, pick, formatAmount } = useI18n();
  const { data, loading, error, reload } = useAsync(listPriceItems, []);
  const [edit, setEdit] = useState<Partial<PriceItem> | null>(null);

  if (loading) return <Loading />;
  if (error) return <ErrorState onRetry={reload} />;
  const items = data ?? [];
  const last = items[items.length - 1];

  return (
    <>
      <div className="toolbar">
        <button
          className="btn btn--sm"
          onClick={() =>
            setEdit({
              category_ru: last?.category_ru ?? '',
              category_ky: last?.category_ky ?? '',
              category_order: last?.category_order ?? 1,
              name_ru: '',
              name_ky: '',
              price_from: null,
              price_to: null,
              note_ru: '',
              note_ky: '',
              is_active: true,
              sort_order: (last?.sort_order ?? 0) + 1,
            })
          }
        >
          <Icon name="plus" size={16} />
          {t.admin.prices.add}
        </button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t.admin.prices.category}</th>
              <th>{t.admin.prices.name}</th>
              <th>{t.prices.price}</th>
              <th>{t.admin.prices.active}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td className="nowrap">{pick(it.category_ru, it.category_ky)}</td>
                <td>
                  <strong>{pick(it.name_ru, it.name_ky)}</strong>
                  {pick(it.note_ru, it.note_ky) && <div className="muted" style={{ fontSize: 13 }}>{pick(it.note_ru, it.note_ky)}</div>}
                </td>
                <td className="nowrap">{formatAmount(it.price_from, it.price_to)}</td>
                <td>{it.is_active ? t.common.yes : t.common.no}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn btn--xs btn--ghost" onClick={() => setEdit(it)}>
                      {t.common.edit}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <PriceForm
          initial={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            reload();
            setEdit(null);
          }}
        />
      )}
    </>
  );
}

function PriceForm({ initial, onClose, onSaved }: { initial: Partial<PriceItem>; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [p, setP] = useState<Partial<PriceItem>>(initial);
  const [from, setFrom] = useState(initial.price_from == null ? '' : String(Number(initial.price_from)));
  const [to, setTo] = useState(initial.price_to == null ? '' : String(Number(initial.price_to)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof PriceItem) => (v: string | boolean | number | null) => setP((x) => ({ ...x, [k]: v }));
  const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\s/g, '').replace(',', '.')));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const pf = num(from);
    const pt = num(to);
    if ((pf !== null && (Number.isNaN(pf) || pf < 0)) || (pt !== null && (Number.isNaN(pt) || pt < 0))) {
      setErr(t.admin.prices.priceFrom);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await savePriceItem({ ...p, slug: p.slug || `price-${Date.now()}`, price_from: pf, price_to: pt });
      onSaved();
    } catch (ex) {
      setErr((ex as { message?: string }).message ?? t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!p.id || !confirm(`${t.common.delete}?`)) return;
    try {
      await deletePriceItem(p.id);
      onSaved();
    } catch {
      setErr(t.common.error);
    }
  };

  return (
    <Modal open wide onClose={onClose} labelledBy="price-title">
      <form className="form-grid" onSubmit={submit}>
        <h3 id="price-title">{p.id ? t.common.edit : t.admin.prices.add}</h3>
        <BiField label={t.admin.prices.category} ru={p.category_ru ?? ''} ky={p.category_ky ?? ''} onRu={set('category_ru')} onKy={set('category_ky')} required />
        <BiField label={t.admin.prices.name} ru={p.name_ru ?? ''} ky={p.name_ky ?? ''} onRu={set('name_ru')} onKy={set('name_ky')} required />
        <div className="lang-tabs">
          <div className="field">
            <label htmlFor="pr-from">{t.admin.prices.priceFrom}</label>
            <input id="pr-from" className="input" inputMode="decimal" value={from} placeholder={t.admin.services.priceHint} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pr-to">{t.admin.prices.priceTo}</label>
            <input id="pr-to" className="input" inputMode="decimal" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <BiField label={t.admin.prices.note} ru={p.note_ru ?? ''} ky={p.note_ky ?? ''} onRu={set('note_ru')} onKy={set('note_ky')} />
        <div className="lang-tabs">
          <div className="field">
            <label htmlFor="pr-cat-order">{t.admin.prices.categoryOrder}</label>
            <input id="pr-cat-order" className="input" type="number" value={p.category_order ?? 0} onChange={(e) => set('category_order')(Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="pr-order">{t.admin.prices.order}</label>
            <input id="pr-order" className="input" type="number" value={p.sort_order ?? 0} onChange={(e) => set('sort_order')(Number(e.target.value))} />
          </div>
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={p.is_active ?? true} onChange={(e) => set('is_active')(e.target.checked)} />
          {t.admin.prices.active}
        </label>
        {err && <div className="alert alert--error">{err}</div>}
        <div className="modal__actions">
          {p.id && (
            <button type="button" className="btn btn--ghost" style={{ marginRight: 'auto', color: 'var(--danger)' }} onClick={remove}>
              <Icon name="trash" size={16} />
              {t.common.delete}
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button className="btn" disabled={busy}>
            {t.common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* =====================================================================
   Отзывы
   ===================================================================== */
export function ReviewsView() {
  const { t, locale } = useI18n();
  const { data, loading, error, reload } = useAsync(listAllReviews, []);
  const [filter, setFilter] = useState<'all' | 'pending' | 'published'>('pending');

  if (loading) return <Loading />;
  if (error) return <ErrorState onRetry={reload} />;
  const list = (data ?? []).filter((r) => (filter === 'all' ? true : filter === 'pending' ? !r.is_published : r.is_published));

  return (
    <>
      <div className="toolbar">
        <div className="tabs">
          {(
            [
              ['pending', t.admin.reviews.pending],
              ['published', t.admin.reviews.published],
              ['all', t.common.all],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className={filter === k ? 'is-active' : ''} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? (
        <div className="panel state">{t.admin.reviews.empty}</div>
      ) : (
        <div className="grid grid--2">
          {list.map((r) => (
            <div key={r.id} className="panel" style={{ marginTop: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                <strong>{r.author_name}</strong>
                <span className={`badge ${r.is_published ? 'badge--confirmed' : 'badge--no_show'}`}>
                  {r.is_published ? t.admin.reviews.published : t.admin.reviews.pending}
                </span>
              </div>
              <Stars value={r.rating} />
              <p style={{ margin: '10px 0', color: 'var(--ink-2)' }}>{r.body}</p>
              <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                {new Date(r.created_at).toLocaleString(locale)}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className={`btn btn--xs ${r.is_published ? 'btn--ghost' : ''}`}
                  onClick={async () => {
                    await setReviewPublished(r.id, !r.is_published);
                    reload();
                  }}
                >
                  {r.is_published ? t.admin.reviews.hide : t.admin.reviews.publish}
                </button>
                <button
                  className="btn btn--xs btn--ghost"
                  style={{ color: 'var(--danger)' }}
                  onClick={async () => {
                    if (!confirm(t.admin.reviews.confirmDelete)) return;
                    await deleteReview(r.id);
                    reload();
                  }}
                >
                  <Icon name="trash" size={14} />
                  {t.common.delete}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* =====================================================================
   Контакты / настройки
   ===================================================================== */
const SETTING_KEYS = ['phone', 'whatsapp', 'instagram', 'hours_ru', 'hours_ky', 'address_ru', 'address_ky', 'map_query'] as const;

export function SettingsView() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useAsync(getSettings, []);
  const [s, setS] = useState<Settings>({});
  const [busy, setBusy] = useState(false);
  const [saved, flash] = useFlash();

  useEffect(() => {
    if (data) setS(data);
  }, [data]);

  if (loading) return <Loading />;
  if (error) return <ErrorState onRetry={reload} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const clean: Settings = {};
      for (const k of SETTING_KEYS) clean[k] = (s[k] ?? '').trim();
      clean.whatsapp = clean.whatsapp.replace(/\D/g, '');
      clean.instagram = clean.instagram.replace(/^@/, '');
      await saveSettings(clean);
      setS(clean);
      flash();
    } catch {
      alert(t.common.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="panel form-grid" onSubmit={submit} style={{ maxWidth: 760 }}>
      {SETTING_KEYS.map((k) => (
        <div key={k} className="field">
          <label htmlFor={`st-${k}`}>{t.admin.settings[k]}</label>
          {k.startsWith('hours') ? (
            <textarea id={`st-${k}`} className="textarea" style={{ minHeight: 90 }} value={s[k] ?? ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
          ) : (
            <input id={`st-${k}`} className="input" value={s[k] ?? ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} />
          )}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <button className="btn" disabled={busy}>
          {t.common.save}
        </button>
        <SavedNote show={saved} />
      </div>
    </form>
  );
}
