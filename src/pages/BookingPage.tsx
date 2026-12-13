import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { doctorName } from '../components/Cards';
import { Icon } from '../components/Icon';
import { ErrorState, Loading, NotConfigured } from '../components/ui';
import { useI18n } from '../i18n';
import { bookAppointment, fetchDoctorCalendar, fetchSlots, isConfigured } from '../lib/api';
import { addDays, bishkekToday, toISO } from '../lib/dates';
import { errorCode, logError } from '../lib/errors';
import { usePageMeta } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { useSiteData } from '../lib/siteData';
import { manageUrl, saveBooking } from '../lib/storage';
import type { BookingResult, DayOff, Schedule } from '../lib/types';

const MAX_DAYS_AHEAD = 60;

export function BookingPage() {
  const { t, pick, lang, formatDate, formatPrice } = useI18n();
  const { query } = useRouter();
  const { services, doctors, loading, error, reload } = useSiteData();
  usePageMeta(`${t.booking.title} — K.Clinic`, t.booking.subtitle);

  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BookingResult | null>(null);

  // Предвыбор услуги/врача из ссылки (?service=…&doctor=…)
  useEffect(() => {
    if (loading) return;
    const qs = query.get('service');
    const qd = query.get('doctor');
    const s = services.find((x) => x.id === qs);
    const d = doctors.find((x) => x.id === qd);
    if (s) setServiceId(s.id);
    if (d) setDoctorId(d.id);
    setStep(s ? (d ? 2 : 1) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const doctor = doctors.find((d) => d.id === doctorId) ?? null;

  const go = (n: number) => {
    setFormError(null);
    setStep(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isConfigured) {
    return (
      <section className="section page-top">
        <div className="container">
          <NotConfigured />
        </div>
      </section>
    );
  }

  if (result) {
    return <BookingSuccess result={result} date={date!} time={time!} onNew={() => window.location.assign('/booking')} />;
  }

  const submit = async () => {
    if (!serviceId || !doctorId || !date || !time) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const r = await bookAppointment({ serviceId, doctorId, date, time, name: name.trim(), phone: phone.trim(), lang });
      saveBooking({ code: r.code, token: r.token, date, time });
      setResult(r);
      window.scrollTo({ top: 0 });
    } catch (e) {
      const code = errorCode(e);
      if (code === 'UNKNOWN') logError('Не удалось создать запись', e);
      const errs = t.booking.errors as Record<string, string>;
      setFormError(errs[code] ?? t.common.error);
      if (code === 'SLOT_TAKEN') {
        setTime(null);
        setStep(3);
      } else if (code === 'INVALID_NAME' || code === 'INVALID_PHONE' || code === 'TOO_MANY_BOOKINGS') {
        setStep(4);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const summaryRows = [
    { icon: 'tooth', label: t.booking.service, value: service ? pick(service.name_ru, service.name_ky) : '' },
    { icon: 'stethoscope', label: t.booking.doctor, value: doctor ? `${t.common.doctorPrefix} ${doctorName(doctor, pick)}` : '' },
    { icon: 'calendar', label: t.booking.date, value: date ? formatDate(date) : '' },
    { icon: 'clock', label: t.booking.time, value: time ?? '' },
  ];

  return (
    <section className="section page-top page-enter" style={{ background: 'linear-gradient(180deg, var(--blue-50), var(--ivory) 420px)' }}>
      <div className="container">
        <div className="section-head">
          <div className="eyebrow">{t.booking.eyebrow}</div>
          <h1 style={{ fontSize: 'clamp(40px,5vw,60px)' }}>{t.booking.title}</h1>
          <p className="lead">{t.booking.subtitle}</p>
        </div>

        <div className="booking">
          <div className="card booking__panel">
            <ol className="stepper" aria-label="steps">
              {t.booking.steps.map((s, i) => (
                <li key={s} className={i < step ? 'is-done' : i === step ? 'is-current' : ''} aria-current={i === step ? 'step' : undefined}>
                  {i + 1}. {s}
                </li>
              ))}
            </ol>

            {formError && step !== 5 && (
              <div className="alert alert--error" style={{ marginBottom: 20 }} role="alert">
                {formError}
              </div>
            )}

            {loading ? (
              <Loading />
            ) : error ? (
              <ErrorState onRetry={reload} />
            ) : (
              <>
                {/* Шаг 1 — услуга */}
                {step === 0 && (
                  <div>
                    <h2>{t.booking.chooseService}</h2>
                    <div className="choice-grid">
                      {services.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`choice ${serviceId === s.id ? 'is-selected' : ''}`}
                          onClick={() => {
                            setServiceId(s.id);
                            go(doctorId ? 2 : 1);
                          }}
                        >
                          <span className="choice__icon">
                            <Icon name={s.icon} />
                          </span>
                          <span>
                            <strong>{pick(s.name_ru, s.name_ky)}</strong>
                            <small>{formatPrice(s.price_from)}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Шаг 2 — врач */}
                {step === 1 && (
                  <div>
                    <h2>{t.booking.chooseDoctor}</h2>
                    <div className="choice-grid">
                      {doctors.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`choice ${doctorId === d.id ? 'is-selected' : ''}`}
                          onClick={() => {
                            if (doctorId !== d.id) {
                              setDate(null);
                              setTime(null);
                            }
                            setDoctorId(d.id);
                            go(2);
                          }}
                        >
                          <span className="choice__icon">
                            {d.photo_url ? <img src={d.photo_url} alt="" /> : <Icon name="user" />}
                          </span>
                          <span>
                            <strong>
                              {t.common.doctorPrefix} {doctorName(d, pick)}
                            </strong>
                            <small>{pick(d.specialization_ru, d.specialization_ky) || t.doctorsSec.title}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                    <StepNav onBack={() => go(0)} />
                  </div>
                )}

                {/* Шаг 3 — дата */}
                {step === 2 && doctorId && (
                  <div>
                    <h2>{t.booking.chooseDate}</h2>
                    <DatePicker
                      doctorId={doctorId}
                      value={date}
                      onChange={(d) => {
                        setDate(d);
                        setTime(null);
                        go(3);
                      }}
                    />
                    <StepNav onBack={() => go(1)} />
                  </div>
                )}

                {/* Шаг 4 — время */}
                {step === 3 && doctorId && date && (
                  <div>
                    <h2>{t.booking.chooseTime}</h2>
                    <p className="muted" style={{ marginTop: -6 }}>
                      {formatDate(date)}
                    </p>
                    <TimePicker
                      doctorId={doctorId}
                      date={date}
                      value={time}
                      onChange={(tm) => {
                        setTime(tm);
                        go(4);
                      }}
                    />
                    <StepNav onBack={() => go(2)} />
                  </div>
                )}

                {/* Шаг 5 — контакты */}
                {step === 4 && (
                  <ContactStep
                    name={name}
                    phone={phone}
                    consent={consent}
                    setName={setName}
                    setPhone={setPhone}
                    setConsent={setConsent}
                    onBack={() => go(3)}
                    onNext={() => go(5)}
                    setError={setFormError}
                  />
                )}

                {/* Шаг 6 — подтверждение */}
                {step === 5 && (
                  <div>
                    <h2>{t.booking.checkTitle}</h2>
                    <div className="card" style={{ padding: 22, boxShadow: 'none', background: 'var(--ivory)' }}>
                      <dl className="ticket" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 20px', margin: 0 }}>
                        {[
                          ...summaryRows.map((r) => ({ label: r.label, value: r.value })),
                          { label: t.booking.patient, value: name },
                          { label: t.booking.phone, value: phone },
                        ].map((r) => (
                          <div key={r.label}>
                            <dt className="muted" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '.08em' }}>
                              {r.label}
                            </dt>
                            <dd style={{ margin: '4px 0 0', fontWeight: 500 }}>{r.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    {formError && (
                      <div className="alert alert--error" style={{ marginTop: 16 }} role="alert">
                        {formError}
                      </div>
                    )}
                    <div className="step-actions">
                      <button className="btn btn--ghost" onClick={() => go(4)} disabled={submitting}>
                        <Icon name="arrowLeft" size={18} />
                        {t.common.back}
                      </button>
                      <button className="btn" onClick={submit} disabled={submitting}>
                        {submitting ? t.booking.submitting : t.booking.confirm}
                        {!submitting && <Icon name="check" size={18} />}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Сводка */}
          <aside className="card summary" aria-live="polite">
            <h3>{t.booking.checkTitle}</h3>
            <dl>
              {summaryRows.map((r, i) => (
                <div key={r.label} className="summary__row">
                  <span className="ic">
                    <Icon name={r.icon} size={18} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <dt>{r.label}</dt>
                    <dd className={r.value ? '' : 'is-empty'} >
                      {r.value || '—'}
                    </dd>
                  </div>
                  {r.value && step < 5 && (
                    <button className="link-btn" style={{ fontSize: 13 }} onClick={() => go(i)}>
                      {t.booking.change}
                    </button>
                  )}
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </div>
    </section>
  );
}

function StepNav({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  return (
    <div className="step-actions">
      <button className="btn btn--ghost btn--sm" onClick={onBack}>
        <Icon name="arrowLeft" size={16} />
        {t.common.back}
      </button>
    </div>
  );
}

/* ---------------- Календарь ---------------- */
function DatePicker({ doctorId, value, onChange }: { doctorId: string; value: string | null; onChange: (d: string) => void }) {
  const { t, locale } = useI18n();
  const today = bishkekToday();
  const last = addDays(today, MAX_DAYS_AHEAD);
  const [cal, setCal] = useState<{ schedules: Schedule[]; daysOff: DayOff[] } | null>(null);
  const [err, setErr] = useState(false);
  const initial = value ? new Date(value + 'T00:00:00') : today;
  const [month, setMonth] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));

  useEffect(() => {
    setCal(null);
    setErr(false);
    fetchDoctorCalendar(doctorId)
      .then(setCal)
      .catch((e) => {
        logError('Не удалось загрузить расписание врача', e);
        setErr(true);
      });
  }, [doctorId]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // понедельник — первый
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (Date | null)[] = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= daysInMonth; d++) out.push(new Date(month.getFullYear(), month.getMonth(), d));
    return out;
  }, [month]);

  if (err) return <ErrorState />;
  if (!cal) return <Loading />;

  const off = new Set(cal.daysOff.map((d) => d.day));
  const isAvailable = (d: Date) => {
    if (d < today || d > last) return false;
    const sch = cal.schedules.find((s) => s.weekday === d.getDay());
    if (!sch || !sch.is_working) return false;
    return !off.has(toISO(d));
  };

  const prevDisabled = month <= new Date(today.getFullYear(), today.getMonth(), 1);
  const nextDisabled = new Date(month.getFullYear(), month.getMonth() + 1, 1) > last;
  const title = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(month);

  return (
    <div className="calendar">
      <div className="calendar__head">
        <button
          className="icon-btn"
          aria-label={t.booking.prevMonth}
          disabled={prevDisabled}
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        >
          <Icon name="chevronLeft" size={18} />
        </button>
        <span className="calendar__title">{title}</span>
        <button
          className="icon-btn"
          aria-label={t.booking.nextMonth}
          disabled={nextDisabled}
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
        >
          <Icon name="chevronRight" size={18} />
        </button>
      </div>
      <div className="calendar__grid">
        {t.booking.weekdays.map((w) => (
          <div key={w} className="calendar__wd">
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const iso = toISO(d);
          const ok = isAvailable(d);
          return (
            <button
              key={iso}
              type="button"
              className={`day ${value === iso ? 'is-selected' : ''} ${iso === toISO(today) ? 'is-today' : ''}`}
              disabled={!ok}
              onClick={() => onChange(iso)}
              aria-label={iso}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Время ---------------- */
function TimePicker({
  doctorId,
  date,
  value,
  onChange,
}: {
  doctorId: string;
  date: string;
  value: string | null;
  onChange: (t: string) => void;
}) {
  const { t } = useI18n();
  const [slots, setSlots] = useState<string[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let alive = true;
    setSlots(null);
    setErr(false);
    fetchSlots(doctorId, date)
      .then((s) => alive && setSlots(s))
      .catch((e) => {
        logError('Не удалось загрузить свободное время', e);
        if (alive) setErr(true);
      });
    return () => {
      alive = false;
    };
  }, [doctorId, date]);

  if (err) return <ErrorState />;
  if (!slots) return <Loading />;
  if (slots.length === 0) return <div className="alert alert--info">{t.booking.noSlots}</div>;

  return (
    <div className="slots">
      {slots.map((s) => (
        <button key={s} type="button" className={`slot ${value === s ? 'is-selected' : ''}`} onClick={() => onChange(s)}>
          {s}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Контакты ---------------- */
function ContactStep(props: {
  name: string;
  phone: string;
  consent: boolean;
  setName: (v: string) => void;
  setPhone: (v: string) => void;
  setConsent: (v: boolean) => void;
  onBack: () => void;
  onNext: () => void;
  setError: (e: string | null) => void;
}) {
  const { t } = useI18n();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = props.name.trim();
    const digits = props.phone.replace(/\D/g, '');
    if (n.length < 2 || n.length > 80) return props.setError(t.booking.errors.INVALID_NAME);
    if (digits.length < 9 || digits.length > 15) return props.setError(t.booking.errors.INVALID_PHONE);
    if (!props.consent) return props.setError(t.booking.errors.consent);
    props.setError(null);
    props.onNext();
  };
  return (
    <form onSubmit={submit} noValidate>
      <h2>{t.booking.yourData}</h2>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="bk-name">{t.booking.name}</label>
          <input
            id="bk-name"
            className="input"
            autoComplete="name"
            value={props.name}
            maxLength={80}
            placeholder={t.booking.namePlaceholder}
            onChange={(e) => props.setName(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="bk-phone">{t.booking.phone}</label>
          <input
            id="bk-phone"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={props.phone}
            maxLength={20}
            placeholder={t.booking.phonePlaceholder}
            onChange={(e) => props.setPhone(e.target.value.replace(/[^\d+\s()-]/g, ''))}
          />
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={props.consent} onChange={(e) => props.setConsent(e.target.checked)} />
          <span>{t.booking.consent}</span>
        </label>
      </div>
      <div className="step-actions">
        <button type="button" className="btn btn--ghost" onClick={props.onBack}>
          <Icon name="arrowLeft" size={18} />
          {t.common.back}
        </button>
        <button type="submit" className="btn">
          {t.common.next}
          <Icon name="arrow" size={18} className="arrow" />
        </button>
      </div>
    </form>
  );
}

/* ---------------- Успех ---------------- */
function BookingSuccess({ result, date, time, onNew }: { result: BookingResult; date: string; time: string; onNew: () => void }) {
  const { t, formatDate } = useI18n();
  const { whatsappUrl } = useSiteData();
  const [copied, setCopied] = useState(false);
  const url = manageUrl(result.token);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = document.getElementById('manage-link') as HTMLInputElement | null;
      el?.select();
      document.execCommand?.('copy');
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const shareText = `K.Clinic — ${t.booking.code}: ${result.code}\n${formatDate(date)}, ${time}\n${url}`;
  const clinicWa = whatsappUrl(`${t.booking.code}: ${result.code}`);

  return (
    <section className="section page-top page-enter" style={{ background: 'linear-gradient(180deg, var(--blue-50), var(--ivory) 420px)' }}>
      <div className="container">
        <div className="card success" style={{ padding: 'clamp(28px,5vw,48px)' }}>
          <div className="success__icon">
            <Icon name="check" size={40} strokeWidth={2} />
          </div>
          <h1 style={{ fontSize: 'clamp(36px,5vw,52px)' }}>{t.booking.successTitle}</h1>
          <p className="lead" style={{ textTransform: 'none' }}>
            <span>{formatDate(date)}</span>, {time}
          </p>
          <p className="muted">{t.booking.successText}</p>
          <div className="muted" style={{ fontSize: 13, marginTop: 18 }}>
            {t.booking.code}
          </div>
          <div className="code-box">{result.code}</div>

          <div style={{ textAlign: 'left' }}>
            <div className="field__label">{t.booking.manageLink}</div>
            <div className="link-box">
              <input id="manage-link" value={url} readOnly onFocus={(e) => e.target.select()} aria-label={t.booking.manageLink} />
              <button className="btn btn--sm" onClick={copy}>
                <Icon name={copied ? 'check' : 'copy'} size={16} />
                {copied ? t.booking.copied : t.booking.copy}
              </button>
            </div>
            <p className="muted" style={{ fontSize: 13, margin: '0 0 22px' }}>
              {t.booking.linkWarning}
            </p>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <Link to={`/my-booking?t=${result.token}`} className="btn btn--block">
              {t.booking.openMy}
            </Link>
            <a className="btn btn--wa btn--block" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={18} />
              {t.booking.sendToWhatsApp}
            </a>
            {clinicWa && (
              <a className="btn btn--ghost btn--block" href={clinicWa} target="_blank" rel="noopener noreferrer">
                {t.common.writeWhatsApp}
              </a>
            )}
            <button className="link-btn" style={{ justifySelf: 'center', marginTop: 8 }} onClick={onNew}>
              {t.booking.newBooking}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
