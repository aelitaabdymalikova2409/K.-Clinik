import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Loading, Modal, StatusBadge } from '../components/ui';
import { useI18n } from '../i18n';
import { addDays, bishkekToday, bishkekTodayISO, toISO } from '../lib/dates';
import { ALL_STATUSES, type Appointment, type AppointmentStatus } from '../lib/types';
import { useAdmin } from './AdminApp';
import { updateAppointment } from './adminApi';

/* =====================================================================
   Статистика
   ===================================================================== */
export function DashboardView() {
  const { t, locale } = useI18n();
  const { appointments, doctors, services, loading, doctorLabel, serviceLabel } = useAdmin();

  const stats = useMemo(() => {
    const today = bishkekTodayISO();
    const from30 = toISO(addDays(bishkekToday(), -30));
    const active = (a: Appointment) => a.status === 'new' || a.status === 'confirmed';
    const last30 = appointments.filter((a) => a.created_at.slice(0, 10) >= from30);
    const count = (list: Appointment[], key: 'doctor_id' | 'service_id') => {
      const m = new Map<string, number>();
      list.filter((a) => !a.status.startsWith('cancelled')).forEach((a) => {
        const k = a[key] ?? '';
        m.set(k, (m.get(k) ?? 0) + 1);
      });
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const days = Array.from({ length: 14 }, (_, i) => toISO(addDays(bishkekToday(), i - 13)));
    const perDay = days.map((d) => ({
      d,
      n: appointments.filter((a) => a.appt_date === d && !a.status.startsWith('cancelled')).length,
    }));
    return {
      today: appointments.filter((a) => a.appt_date === today && active(a)).length,
      upcoming: appointments.filter((a) => a.appt_date >= today && active(a)).length,
      newCount: appointments.filter((a) => a.status === 'new').length,
      total30: last30.length,
      cancelled30: last30.filter((a) => a.status.startsWith('cancelled')).length,
      clients: new Set(appointments.map((a) => a.patient_phone)).size,
      byDoctor: count(last30, 'doctor_id'),
      byService: count(last30, 'service_id').slice(0, 8),
      perDay,
      todayISO: today,
    };
  }, [appointments]);

  if (loading) return <Loading />;

  const maxDoc = Math.max(1, ...stats.byDoctor.map(([, n]) => n));
  const maxSrv = Math.max(1, ...stats.byService.map(([, n]) => n));
  const maxDay = Math.max(1, ...stats.perDay.map((p) => p.n));

  return (
    <>
      <div className="stat-grid">
        {[
          { v: stats.today, l: t.admin.stats.today },
          { v: stats.upcoming, l: t.admin.stats.upcoming },
          { v: stats.newCount, l: t.admin.stats.newCount },
          { v: stats.total30, l: t.admin.stats.total30 },
          { v: stats.cancelled30, l: t.admin.stats.cancelled30 },
          { v: stats.clients, l: t.admin.stats.clients },
        ].map((s) => (
          <div key={s.l} className="stat">
            <div className="stat__value">{s.v}</div>
            <div className="stat__label">{s.l}</div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>{t.admin.stats.byDay}</h3>
        <div className="cols">
          {stats.perDay.map((p) => (
            <div key={p.d} className="cols__col" title={`${p.d}: ${p.n}`}>
              <span>{p.n || ''}</span>
              <div className={`cols__bar ${p.d === stats.todayISO ? 'is-today' : ''}`} style={{ height: `${(p.n / maxDay) * 100}%` }} />
              <span>{new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(new Date(p.d + 'T00:00:00'))}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="two-cols" style={{ marginTop: 18 }}>
        <div className="panel" style={{ marginTop: 0 }}>
          <h3>{t.admin.stats.byDoctor}</h3>
          <div className="bars">
            {(stats.byDoctor.length ? stats.byDoctor : doctors.map((d) => [d.id, 0] as [string, number])).map(([id, n]) => (
              <div key={id} className="bar-row">
                <span>{doctorLabel(id)}</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(n / maxDoc) * 100}%` }} />
                </div>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="panel" style={{ marginTop: 0 }}>
          <h3>{t.admin.stats.byService}</h3>
          <div className="bars">
            {stats.byService.length === 0 && services.length > 0 && <span className="muted">—</span>}
            {stats.byService.map(([id, n]) => (
              <div key={id} className="bar-row">
                <span>{serviceLabel(id || null)}</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(n / maxSrv) * 100}%` }} />
                </div>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

/* =====================================================================
   Записи
   ===================================================================== */
type Tab = 'all' | 'new' | 'upcoming' | 'cancelled';

export function AppointmentsView() {
  const { t, locale } = useI18n();
  const { appointments, doctors, loading, doctorLabel, serviceLabel, reloadAppointments } = useAdmin();
  const [tab, setTab] = useState<Tab>('all');
  const [status, setStatus] = useState<'' | AppointmentStatus>('');
  const [doctor, setDoctor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const list = useMemo(() => {
    const today = bishkekTodayISO();
    const query = q.trim().toLowerCase();
    let l = appointments;
    if (tab === 'new') l = l.filter((a) => a.status === 'new');
    if (tab === 'upcoming')
      l = l
        .filter((a) => a.appt_date >= today && (a.status === 'new' || a.status === 'confirmed'))
        .sort((a, b) => (a.appt_date + a.appt_time).localeCompare(b.appt_date + b.appt_time));
    if (tab === 'cancelled') l = l.filter((a) => a.status.startsWith('cancelled'));
    if (status) l = l.filter((a) => a.status === status);
    if (doctor) l = l.filter((a) => a.doctor_id === doctor);
    if (from) l = l.filter((a) => a.appt_date >= from);
    if (to) l = l.filter((a) => a.appt_date <= to);
    if (query)
      l = l.filter(
        (a) =>
          a.patient_name.toLowerCase().includes(query) ||
          a.patient_phone.includes(query.replace(/\s/g, '')) ||
          a.code.toLowerCase().includes(query),
      );
    return l;
  }, [appointments, tab, status, doctor, from, to, q]);

  const changeStatus = async (a: Appointment, s: AppointmentStatus) => {
    setBusyId(a.id);
    try {
      await updateAppointment(a.id, { status: s });
      await reloadAppointments();
    } catch {
      alert(t.common.error);
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const header = ['code', 'date', 'time', 'patient', 'phone', 'service', 'doctor', 'status', 'created_at', 'note'];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = list.map((a) =>
      [a.code, a.appt_date, a.appt_time, a.patient_name, a.patient_phone, serviceLabel(a.service_id), doctorLabel(a.doctor_id), t.status[a.status], a.created_at, a.admin_note]
        .map((v) => esc(String(v ?? '')))
        .join(','),
    );
    const blob = new Blob(['﻿' + [header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `k-clinic-appointments-${bishkekTodayISO()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Loading />;

  const tabs: { k: Tab; l: string }[] = [
    { k: 'all', l: t.common.all },
    { k: 'new', l: t.admin.appts.onlyNew },
    { k: 'upcoming', l: t.admin.appts.upcoming },
    { k: 'cancelled', l: t.admin.appts.onlyCancelled },
  ];

  return (
    <>
      <div className="toolbar">
        <div className="tabs">
          {tabs.map((x) => (
            <button key={x.k} className={tab === x.k ? 'is-active' : ''} onClick={() => setTab(x.k)}>
              {x.l}
            </button>
          ))}
        </div>
        <button className="btn btn--ghost btn--sm" onClick={exportCsv} style={{ marginLeft: 'auto' }}>
          <Icon name="download" size={16} />
          {t.admin.appts.export}
        </button>
      </div>
      <div className="toolbar">
        <input className="input input--sm" style={{ minWidth: 220 }} placeholder={t.admin.appts.searchPh} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select select--sm" value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus | '')} aria-label={t.admin.appts.filterStatus}>
          <option value="">{t.admin.appts.filterStatus}: {t.common.all}</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.status[s]}
            </option>
          ))}
        </select>
        <select className="select select--sm" value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label={t.admin.appts.filterDoctor}>
          <option value="">{t.admin.appts.filterDoctor}: {t.common.all}</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {doctorLabel(d.id)}
            </option>
          ))}
        </select>
        <label className="muted" style={{ fontSize: 13 }}>
          {t.admin.appts.from}{' '}
          <input type="date" className="input input--sm" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="muted" style={{ fontSize: 13 }}>
          {t.admin.appts.to} <input type="date" className="input input--sm" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {list.length === 0 ? (
        <div className="panel state">{t.admin.appts.empty}</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t.booking.date}</th>
                <th>{t.my.name}</th>
                <th>{t.booking.service}</th>
                <th>{t.booking.doctor}</th>
                <th>{t.my.status}</th>
                <th>{t.admin.appts.changeStatus}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className={a.status === 'new' ? 'is-new' : ''}>
                  <td className="nowrap">
                    <strong>{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(a.appt_date + 'T00:00:00'))}</strong>{' '}
                    {a.appt_time}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {a.code}
                    </div>
                  </td>
                  <td>
                    {a.patient_name}
                    <div>
                      <a href={`tel:${a.patient_phone}`} className="muted" style={{ fontSize: 13 }}>
                        {a.patient_phone}
                      </a>
                    </div>
                  </td>
                  <td>{serviceLabel(a.service_id)}</td>
                  <td className="nowrap">{doctorLabel(a.doctor_id)}</td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                  <td>
                    <select
                      className="select select--sm"
                      value={a.status}
                      disabled={busyId === a.id}
                      onChange={(e) => changeStatus(a, e.target.value as AppointmentStatus)}
                      aria-label={t.admin.appts.changeStatus}
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {t.status[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="row-actions">
                      <a
                        className="btn btn--xs btn--wa"
                        href={`https://wa.me/${a.patient_phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="WhatsApp"
                      >
                        <Icon name="whatsapp" size={14} />
                      </a>
                      <button className="btn btn--xs btn--ghost" onClick={() => setSelected(a)}>
                        {t.common.edit}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AppointmentModal appt={selected} onClose={() => setSelected(null)} />
    </>
  );
}

function AppointmentModal({ appt, onClose }: { appt: Appointment | null; onClose: () => void }) {
  const { t, formatDate, locale } = useI18n();
  const { doctorLabel, serviceLabel, reloadAppointments } = useAdmin();
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<AppointmentStatus>('new');
  const [busy, setBusy] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);

  if (appt && appt.id !== lastId) {
    setLastId(appt.id);
    setNote(appt.admin_note);
    setStatus(appt.status);
  }
  if (!appt) return null;

  const save = async () => {
    setBusy(true);
    try {
      await updateAppointment(appt.id, { status, admin_note: note });
      await reloadAppointments();
      onClose();
    } catch {
      alert(t.common.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} labelledBy="appt-title">
      <h3 id="appt-title">{appt.code}</h3>
      <div className="form-grid">
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, margin: 0, fontSize: 14 }}>
          <div>
            <dt className="muted">{t.my.name}</dt>
            <dd style={{ margin: 0 }}>{appt.patient_name}</dd>
          </div>
          <div>
            <dt className="muted">{t.booking.phone}</dt>
            <dd style={{ margin: 0 }}>
              <a href={`tel:${appt.patient_phone}`}>{appt.patient_phone}</a>
            </dd>
          </div>
          <div>
            <dt className="muted">{t.booking.service}</dt>
            <dd style={{ margin: 0 }}>{serviceLabel(appt.service_id)}</dd>
          </div>
          <div>
            <dt className="muted">{t.booking.doctor}</dt>
            <dd style={{ margin: 0 }}>{doctorLabel(appt.doctor_id)}</dd>
          </div>
          <div>
            <dt className="muted">{t.booking.date}</dt>
            <dd style={{ margin: 0 }}>
              {formatDate(appt.appt_date)}, {appt.appt_time}
            </dd>
          </div>
          <div>
            <dt className="muted">{t.admin.appts.created}</dt>
            <dd style={{ margin: 0 }}>{new Date(appt.created_at).toLocaleString(locale)}</dd>
          </div>
        </dl>
        <div className="field">
          <label htmlFor="ap-status">{t.my.status}</label>
          <select id="ap-status" className="select" value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.status[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ap-note">{t.admin.appts.note}</label>
          <textarea id="ap-note" className="textarea" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div className="modal__actions">
        <button className="btn btn--ghost" onClick={onClose}>
          {t.common.close}
        </button>
        <button className="btn" onClick={save} disabled={busy}>
          {t.common.save}
        </button>
      </div>
    </Modal>
  );
}

/* =====================================================================
   Клиенты
   ===================================================================== */
export function ClientsView() {
  const { t, locale } = useI18n();
  const { appointments, loading } = useAdmin();
  const [q, setQ] = useState('');

  const clients = useMemo(() => {
    const m = new Map<string, { phone: string; name: string; visits: number; cancelled: number; last: string }>();
    // appointments отсортированы от новых к старым — первое имя = актуальное
    for (const a of appointments) {
      const c = m.get(a.patient_phone);
      const when = `${a.appt_date} ${a.appt_time}`;
      if (!c) {
        m.set(a.patient_phone, {
          phone: a.patient_phone,
          name: a.patient_name,
          visits: 1,
          cancelled: a.status.startsWith('cancelled') ? 1 : 0,
          last: when,
        });
      } else {
        c.visits += 1;
        if (a.status.startsWith('cancelled')) c.cancelled += 1;
        if (when > c.last) c.last = when;
      }
    }
    const query = q.trim().toLowerCase();
    return [...m.values()]
      .filter((c) => !query || c.name.toLowerCase().includes(query) || c.phone.includes(query))
      .sort((a, b) => b.last.localeCompare(a.last));
  }, [appointments, q]);

  if (loading) return <Loading />;

  return (
    <>
      <div className="toolbar">
        <input className="input input--sm" style={{ minWidth: 240 }} placeholder={t.common.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {clients.length === 0 ? (
        <div className="panel state">{t.admin.clients.empty}</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t.my.name}</th>
                <th>{t.booking.phone}</th>
                <th>{t.admin.clients.visits}</th>
                <th>{t.admin.clients.cancelled}</th>
                <th>{t.admin.clients.last}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.phone}>
                  <td>{c.name}</td>
                  <td>
                    <a href={`tel:${c.phone}`}>{c.phone}</a>
                  </td>
                  <td>{c.visits}</td>
                  <td>{c.cancelled}</td>
                  <td className="nowrap">
                    {new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(c.last.slice(0, 10) + 'T00:00:00'))}{' '}
                    {c.last.slice(11)}
                  </td>
                  <td>
                    <div className="row-actions">
                      <a className="btn btn--xs btn--wa" href={`https://wa.me/${c.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                        <Icon name="whatsapp" size={14} />
                        WhatsApp
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
