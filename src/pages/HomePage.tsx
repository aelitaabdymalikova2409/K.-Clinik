import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Reveal, SectionHead } from '../components/ui';
import { useI18n } from '../i18n';
import { usePageMeta } from '../lib/hooks';
import { Link } from '../lib/router';
import { useSiteData } from '../lib/siteData';
import { ContactsSection, DoctorsSection, PriceListSection, ReviewsSection, ServicesSection } from './sections';

const ADV_ICONS = ['stethoscope', 'heart', 'shield', 'calendar'];

export function HomePage() {
  const { t, pick } = useI18n();
  const { settings } = useSiteData();
  usePageMeta(`${t.meta.homeTitle} | ${t.hero.title}`, t.meta.description);

  return (
    <div className="page-enter">
      {/* ---------- Первый экран ---------- */}
      <section className="hero">
        <div className="container hero__grid">
          <div>
            <div className="hero__brand">
              <Logo size={46} withText={false} />
              <div>
                <div className="logo__text" style={{ fontSize: 30 }}>
                  K<span className="logo__dot">.</span>Clinic
                </div>
                <div className="muted" style={{ fontSize: 13, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  {t.hero.eyebrow}
                </div>
              </div>
            </div>
            <h1 className="hero__title">{t.hero.title}</h1>
            <p className="lead">{t.hero.subtitle}</p>
            <div className="hero__actions">
              <Link to="/booking" className="btn">
                {t.hero.ctaBook}
                <Icon name="arrow" size={18} className="arrow" />
              </Link>
              <Link to="/#services" className="btn btn--ghost">
                {t.hero.ctaServices}
              </Link>
            </div>
            <ul className="hero__perks">
              {t.advantages.items.slice(0, 3).map((a) => (
                <li key={a.title}>
                  <span className="check">
                    <Icon name="check" size={14} strokeWidth={2.2} />
                  </span>
                  {a.title}
                </li>
              ))}
            </ul>
          </div>

          <div className="hero__media" role="img" aria-label="K.Clinic">
            <div className="hero__art">
              <Icon name="tooth" strokeWidth={0.35} />
            </div>
            <div className="float-card float-card--b">
              <span className="float-card__icon">
                <Icon name="calendar" />
              </span>
              <div>
                <strong>{t.hero.online}</strong>
                <small>{t.hero.onlineNote}</small>
              </div>
            </div>
            <div className="float-card float-card--a">
              <span className="float-card__icon">
                <Icon name="sparkle" />
              </span>
              <div>
                <strong>K.Clinic</strong>
                <small>{pick(settings.address_ru, settings.address_ky) || 'Проспект Чынгыза Айтматова, 73/1'}</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Преимущества ---------- */}
      <section className="section section--white" style={{ paddingTop: 'clamp(56px,7vw,96px)' }}>
        <div className="container">
          <SectionHead title={t.advantages.title} center />
          <div className="grid grid--4">
            {t.advantages.items.map((a, i) => (
              <Reveal key={a.title} delay={i * 80}>
                <div className="card adv" style={{ height: '100%' }}>
                  <div className="adv__icon">
                    <Icon name={ADV_ICONS[i]} />
                  </div>
                  <h3>{a.title}</h3>
                  <p>{a.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- О клинике ---------- */}
      <section className="section section--beige">
        <div className="container about">
          <Reveal>
            <div className="about__media">
              <div className="about__art">
                <Icon name="sparkle" size={160} strokeWidth={0.4} />
              </div>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="eyebrow">{t.about.eyebrow}</div>
            <h2>{t.about.title}</h2>
            <p className="lead">{t.about.text}</p>
            <div className="about__stats">
              {[
                { icon: 'tooth', label: t.nav.services },
                { icon: 'stethoscope', label: t.nav.doctors },
                { icon: 'calendar', label: t.hero.online },
              ].map((s) => (
                <div key={s.label} className="about__stat">
                  <Icon name={s.icon} size={26} style={{ margin: '0 auto' }} />
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <ServicesSection limit={6} />
      <PriceListSection />
      <DoctorsSection />
      <ReviewsSection limit={3} />

      {/* ---------- CTA ---------- */}
      <section className="section section--white" style={{ paddingBottom: 0 }}>
        <div className="container">
          <Reveal>
            <div className="cta">
              <div>
                <h2>{t.hero.title}</h2>
                <p>{t.booking.subtitle}</p>
              </div>
              <Link to="/booking" className="btn btn--light">
                {t.common.book}
                <Icon name="arrow" size={18} className="arrow" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <ContactsSection />
    </div>
  );
}
