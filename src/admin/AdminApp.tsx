import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LangSwitch } from '../components/Header';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Loading, NotConfigured } from '../components/ui';
import { useI18n } from '../i18n';
import { usePageMeta } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import type { Appointment, Doctor, Service } from '../lib/types';
import '../styles/admin.css';
import {
  checkIsAdmin,
  getSession,
  isConfigured,
  listAppointments,
  listDoctors,
  listServices,
  onAuthChange,
  signIn,
  signOut,
  subscribeAppointments,
  type Session,
} from './adminApi';
import { AppointmentsView, ClientsView, DashboardView } from './views';
import { DoctorsView, PricesView, ReviewsView, ScheduleView, ServicesView, SettingsView } from './manage';

/* ---------- Общие данные панели ---------- */
interface AdminData {
  appointments: Appointment[];
  doctors: Doctor[];
  services: Service[];
  loading: boolean;
  reloadAppointments: () => Promise<void>;
  reloadCatalog: () => Promise<void>;
  doctorLabel: (id: string | null) => string;
  serviceLabel: (id: string | null) => string;
}
const AdminCtx = createContext<AdminData | null>(null);
export function useAdmin(): AdminData {
  const c = useContext(AdminCtx);
  if (!c) throw new Error('useAdmin outside provider');
  return c;
}

function AdminDataProvider({ children, onNew }: { children: ReactNode; onNew: () => void }) {
  const { pick } = useI18n();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  const reloadAppointments = useCallback(async () => {
    setAppointments(await listAppointments());
  }, []);
  const reloadCatalog = useCallback(async () => {
    const [d, s] = await Promise.all([listDoctors(), listServices()]);
    setDoctors(d);
    setServices(s);
  }, []);

  useEffect(() => {
    Promise.all([reloadAppointments(), reloadCatalog()]).finally(() => setLoading(false));
    // Новые записи появляются без перезагрузки страницы
    return subscribeAppointments((ev) => {
      reloadAppointments();
      if (ev === 'INSERT') onNew();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doctorLabel = (id: string | null) => {
    const d = doctors.find((x) => x.id === id);
    return d ? [pick(d.first_name_ru, d.first_name_ky), pick(d.last_name_ru, d.last_name_ky)].filter(Boolean).join(' ') : '—';
  };
  const serviceLabel = (id: string | null) => {
    const s = services.find((x) => x.id === id);
    return s ? pick(s.name_ru, s.name_ky) : '—';
  };

  return (
    <AdminCtx.Provider
      value={{ appointments, doctors, services, loading, reloadAppointments, reloadCatalog, doctorLabel, serviceLabel }}
    >
      {children}
    </AdminCtx.Provider>
  );
}

/* ---------- Вход ---------- */
function LoginView() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await signIn(email.trim(), password);
    } catch {
      setErr(t.admin.wrongCredentials);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="card login__card form-grid" onSubmit={submit}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Logo size={36} />
          <LangSwitch />
        </div>
        <h1 style={{ fontSize: 32, margin: '8px 0 0' }}>{t.admin.login}</h1>
        <div className="field">
          <label htmlFor="ad-email">{t.admin.email}</label>
          <input id="ad-email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ad-pass">{t.admin.password}</label>
          <input
            id="ad-pass"
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {err && <div className="alert alert--error">{err}</div>}
        <button className="btn btn--block" disabled={busy}>
          {busy ? t.common.loading : t.admin.signIn}
        </button>
        <Link to="/" className="link-btn" style={{ justifySelf: 'center' }}>
          ← {t.admin.toSite}
        </Link>
      </form>
    </div>
  );
}

/* ---------- Каркас ---------- */
const SECTIONS = [
  { path: '/admin', key: 'dashboard', icon: 'chart' },
  { path: '/admin/appointments', key: 'appointments', icon: 'calendar' },
  { path: '/admin/clients', key: 'clients', icon: 'users' },
  { path: '/admin/doctors', key: 'doctors', icon: 'stethoscope' },
  { path: '/admin/schedule', key: 'schedule', icon: 'clock' },
  { path: '/admin/services', key: 'services', icon: 'tooth' },
  { path: '/admin/prices', key: 'prices', icon: 'list' },
  { path: '/admin/reviews', key: 'reviews', icon: 'star' },
  { path: '/admin/settings', key: 'settings', icon: 'settings' },
] as const;

function Shell({ email }: { email: string }) {
  const { t } = useI18n();
  const { pathname } = useRouter();
  const { appointments } = useAdmin();
  const [open, setOpen] = useState(false);
  const path = pathname.replace(/\/+$/, '') || '/admin';
  const current = SECTIONS.find((s) => s.path === path) ?? SECTIONS[0];
  const newCount = appointments.filter((a) => a.status === 'new').length;
  usePageMeta(`${t.admin.nav[current.key]} — K.Clinic Admin`);

  useEffect(() => setOpen(false), [pathname]);

  const views: Record<string, ReactNode> = {
    dashboard: <DashboardView />,
    appointments: <AppointmentsView />,
    clients: <ClientsView />,
    doctors: <DoctorsView />,
    schedule: <ScheduleView />,
    services: <ServicesView />,
    prices: <PricesView />,
    reviews: <ReviewsView />,
    settings: <SettingsView />,
  };

  return (
    <div className="admin">
      <aside className={`admin__side ${open ? 'is-open' : ''}`}>
        <Link to="/admin">
          <Logo size={34} />
        </Link>
        <nav className="admin__nav">
          {SECTIONS.map((s) => (
            <Link key={s.key} to={s.path} className={current.key === s.key ? 'is-active' : ''}>
              <Icon name={s.icon} size={19} />
              {t.admin.nav[s.key]}
              {s.key === 'appointments' && newCount > 0 && <span className="count">{newCount}</span>}
            </Link>
          ))}
        </nav>
        <div className="admin__side-foot">
          <LangSwitch />
          <div className="muted" style={{ fontSize: 12, wordBreak: 'break-all' }}>
            {email}
          </div>
          <Link to="/" className="btn btn--ghost btn--sm">
            {t.admin.toSite}
          </Link>
          <button className="btn btn--sm" onClick={() => signOut()}>
            <Icon name="logout" size={16} />
            {t.admin.signOut}
          </button>
        </div>
      </aside>
      {open && <div className="modal-backdrop" style={{ zIndex: 65 }} onClick={() => setOpen(false)} />}
      <div>
        <div className="admin__mobilebar">
          <Logo size={30} />
          <button className="burger" style={{ display: 'inline-flex' }} onClick={() => setOpen(true)} aria-label={t.nav.menu}>
            <Icon name="menu" />
          </button>
        </div>
        <main className="admin__main">
          <div className="admin__top">
            <h1>{t.admin.nav[current.key]}</h1>
          </div>
          {views[current.key]}
        </main>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const { t } = useI18n();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let m = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!m) {
      m = document.createElement('meta');
      m.name = 'robots';
      document.head.appendChild(m);
    }
    m.content = 'noindex, nofollow';
    if (!isConfigured) return;
    getSession().then(setSession);
    return onAuthChange(setSession);
  }, []);

  useEffect(() => {
    setIsAdmin(null);
    if (session) checkIsAdmin().then(setIsAdmin).catch(() => setIsAdmin(false));
  }, [session?.user.id]);

  const notifyNew = useCallback(() => {
    setToast(t.admin.appts.newBadge);
    try {
      // короткий звуковой сигнал о новой записи
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.05;
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.18);
    } catch {
      /* без звука */
    }
    window.setTimeout(() => setToast(null), 5000);
  }, [t]);

  if (!isConfigured) {
    return (
      <div className="login">
        <div className="card login__card">
          <NotConfigured />
        </div>
      </div>
    );
  }
  if (session === undefined) return <Loading />;
  if (!session) return <LoginView />;
  if (isAdmin === null) return <Loading />;
  if (!isAdmin) {
    return (
      <div className="login">
        <div className="card login__card form-grid">
          <Logo size={36} />
          <div className="alert alert--error">{t.admin.notAdmin}</div>
          <button className="btn" onClick={() => signOut()}>
            {t.admin.signOut}
          </button>
        </div>
      </div>
    );
  }

  return (
    <AdminDataProvider onNew={notifyNew}>
      {toast && (
        <div className="toast" role="status">
          <Icon name="calendar" size={18} />
          {toast}
        </div>
      )}
      <Shell email={session.user.email ?? ''} />
    </AdminDataProvider>
  );
}
