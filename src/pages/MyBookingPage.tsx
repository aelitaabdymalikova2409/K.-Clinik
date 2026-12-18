import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Loading, Modal, NotConfigured, StatusBadge } from '../components/ui';
import { useI18n } from '../i18n';
import { cancelMyAppointment, getMyAppointment, isConfigured } from '../lib/api';
import { errorCode, logError } from '../lib/errors';
import { usePageMeta } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { useSiteData } from '../lib/siteData';
import { extractToken, loadSavedBookings } from '../lib/storage';
import type { MyAppointment } from '../lib/types';

export function MyBookingPage() {
  const { t, pick, formatDate } = useI18n();
  const { query, navigate } = useRouter();
  const { whatsappUrl } = useSiteData();
  usePageMeta(`${t.my.title} — K.Clinic`);

  const token = extractToken(query.get('t') ?? '');
  const [appt, setAppt] = useState<MyAppointment | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'notfound' | 'error' | 'ready'>('idle');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [input, setInput] = useState('');

  // Личная страница — запрещаем индексацию поисковиками
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow';
    return () => {
      meta?.remove();
    };
  }, []);

  const load = async (tok: string) => {
    setState('loading');
    setMessage(null);
    try {
      const a = await getMyAppointment(tok);
      if (a) {
        setAppt(a);
        setState('ready');
      } else {
        setAppt(null);
        setState('notfound');
      }
    } catch (e) {
      logError('Не удалось загрузить запись', e);
      setState('error');
    }
  };

  useEffect(() => {
    if (token && isConfigured) load(token);
    else setState('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const doCancel = async () => {
    if (!token) return;
    setCancelling(true);
    try {
      await cancelMyAppointment(token);
      setConfirmOpen(false);
      await load(token);
      setMessage({ kind: 'success', text: t.my.cancelled });
    } catch (e) {
      const code = errorCode(e) as keyof typeof t.my.errors;
      setConfirmOpen(false);
      setMessage({ kind: 'error', text: t.my.errors[code] ?? t.common.error });
      await load(token);
    } finally {
      setCancelling(false);
    }
  };

  const openFromInput = (e: FormEvent) => {
    e.preventDefault();
    const tok = extractToken(input);
    if (tok) navigate(`/my-booking?t=${tok}`);
    else setState('notfound');
  };

  const saved = loadSavedBookings();
  const wa = whatsappUrl(appt ? `K.Clinic — ${t.my.code}: ${appt.code}` : undefined);

  return (
    <section className="section page-top page-enter" style={{ background: 'linear-gradient(180deg, var(--blue-50), var(--ivory) 420px)' }}>
      <div className="container">
        <div className="section-head section-head--center">
          <div className="eyebrow">{t.my.eyebrow}</div>
          <h1 style={{ fontSize: 'clamp(40px,5vw,60px)' }}>{t.my.title}</h1>
          <p className="lead">{t.my.subtitle}</p>
        </div>

        {!isConfigured ? (
          <NotConfigured />
        ) : state === 'loading' ? (
          <Loading />
        ) : state === 'ready' && appt ? (
          <article className="card ticket">
            <div className="ticket__head">
              <div>
                <div className="muted" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '.1em' }}>
                  {t.my.code}
                </div>
                <div className="display" style={{ fontSize: 30, margin: 0 }}>
                  {appt.code}
                </div>
              </div>
              <StatusBadge status={appt.status} />
            </div>
            <div className="ticket__body">
              {message && (
                <div className={`alert alert--${message.kind}`} style={{ marginBottom: 22 }} role="status">
                  <Icon name={message.kind === 'success' ? 'check' : 'close'} size={20} />
                  {message.text}
                </div>
              )}
              <dl>
                <div>
                  <dt>{t.my.name}</dt>
                  <dd>{appt.patient_name}</dd>
                </div>
                <div>
                  <dt>{t.my.service}</dt>
                  <dd>{pick(appt.service_name_ru, appt.service_name_ky) || '—'}</dd>
                </div>
                <div>
                  <dt>{t.my.doctor}</dt>
                  <dd>
                    {t.common.doctorPrefix} {pick(appt.doctor_name_ru, appt.doctor_name_ky)}
                  </dd>
                </div>
                <div>
                  <dt>{t.my.date}</dt>
                  <dd>{formatDate(appt.appt_date)}</dd>
                </div>
                <div>
                  <dt>{t.my.time}</dt>
                  <dd>{appt.appt_time}</dd>
                </div>
                <div>
                  <dt>{t.my.status}</dt>
                  <dd>
                    <StatusBadge status={appt.status} />
                  </dd>
                </div>
              </dl>

              {appt.can_cancel ? (
                <button className="btn btn--danger btn--block" onClick={() => setConfirmOpen(true)}>
                  <Icon name="close" size={18} />
                  {t.my.cancelBtn}
                </button>
              ) : (
                <div className="alert alert--info">{t.my.cannotCancel}</div>
              )}

              <div style={{ marginTop: 24, paddingTop: 22, borderTop: '1px solid var(--line)', textAlign: 'center' }}>
                <p className="muted" style={{ margin: '0 0 12px' }}>
                  {t.my.help}
                </p>
                {wa ? (
                  <a className="btn btn--wa" href={wa} target="_blank" rel="noopener noreferrer">
                    <Icon name="whatsapp" size={18} />
                    {t.common.writeWhatsApp}
                  </a>
                ) : (
                  <Link to="/contacts" className="btn btn--ghost">
                    {t.nav.contacts}
                  </Link>
                )}
              </div>
            </div>
          </article>
        ) : (
          <div className="card" style={{ maxWidth: 620, margin: '0 auto', padding: 'clamp(24px,4vw,36px)' }}>
            {state === 'notfound' && (
              <div className="alert alert--error" style={{ marginBottom: 18 }}>
                {t.my.notFound}
              </div>
            )}
            {state === 'error' && (
              <div className="alert alert--error" style={{ marginBottom: 18 }}>
                {t.common.error}
              </div>
            )}
            <p className="muted" style={{ marginTop: 0 }}>
              {t.my.noToken}
            </p>
            <form onSubmit={openFromInput} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: '1 1 260px' }}
                value={input}
                placeholder={t.my.linkPlaceholder}
                onChange={(e) => setInput(e.target.value)}
                aria-label={t.my.linkPlaceholder}
              />
              <button className="btn">{t.my.open}</button>
            </form>

            {saved.length > 0 && (
              <div style={{ marginTop: 28 }}>
                <div className="field__label" style={{ marginBottom: 10 }}>
                  {t.my.recent}
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {saved.map((b) => (
                    <Link key={b.token} to={`/my-booking?t=${b.token}`} className="choice">
                      <span className="choice__icon">
                        <Icon name="calendar" />
                      </span>
                      <span>
                        <strong>{b.code}</strong>
                        <small>
                          {formatDate(b.date)}, {b.time}
                        </small>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {whatsappUrl() && (
              <div style={{ marginTop: 24, textAlign: 'center' }}>
                <p className="muted" style={{ margin: '0 0 10px' }}>
                  {t.my.help}
                </p>
                <a className="btn btn--wa" href={whatsappUrl()!} target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" size={18} />
                  {t.common.writeWhatsApp}
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      <Modal open={confirmOpen} onClose={() => !cancelling && setConfirmOpen(false)} labelledBy="cancel-title">
        <h3 id="cancel-title">{t.my.confirmTitle}</h3>
        <p className="lead">{t.my.confirmText}</p>
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={() => setConfirmOpen(false)} disabled={cancelling}>
            {t.my.confirmNo}
          </button>
          <button className="btn btn--danger" onClick={doCancel} disabled={cancelling}>
            {cancelling ? t.common.loading : t.my.confirmYes}
          </button>
        </div>
      </Modal>
    </section>
  );
}
