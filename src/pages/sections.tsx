import { useState, type FormEvent } from 'react';
import { DoctorCard, ServiceCard } from '../components/Cards';
import { Icon } from '../components/Icon';
import { ErrorState, Loading, NotConfigured, Reveal, SectionHead, Stars, StarsInput } from '../components/ui';
import { useI18n } from '../i18n';
import { fetchPriceList, fetchReviews, isConfigured, submitReview } from '../lib/api';
import type { PriceItem } from '../lib/types';
import { errorCode } from '../lib/errors';
import { useAsync } from '../lib/hooks';
import { Link } from '../lib/router';
import { useSiteData } from '../lib/siteData';

/* ---------------- Услуги ---------------- */
export function ServicesSection({ limit, standalone }: { limit?: number; standalone?: boolean }) {
  const { t } = useI18n();
  const { services, loading, error, reload } = useSiteData();
  const list = limit ? services.slice(0, limit) : services;
  return (
    <section id="services" className={`section ${standalone ? 'page-top' : 'section--white'}`}>
      <div className="container">
        <div className="section-head__row">
          <SectionHead eyebrow={t.servicesSec.eyebrow} title={t.servicesSec.title} subtitle={t.servicesSec.subtitle} />
          {limit && services.length > limit && (
            <Link to="/services" className="btn btn--ghost">
              {t.servicesSec.viewAll}
              <Icon name="arrow" size={18} className="arrow" />
            </Link>
          )}
        </div>
        {!isConfigured ? (
          <NotConfigured />
        ) : loading ? (
          <div className="grid grid--3">
            {Array.from({ length: limit ?? 6 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 360 }} />
            ))}
          </div>
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : (
          <div className="grid grid--3">
            {list.map((s, i) => (
              <Reveal key={s.id} delay={(i % 3) * 80}>
                <ServiceCard s={s} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Прайс-лист ---------------- */
export function PriceListSection() {
  const { t, pick, formatAmount } = useI18n();
  const { data, loading, error, reload } = useAsync(() => (isConfigured ? fetchPriceList() : Promise.resolve([] as PriceItem[])), []);

  const groups: { key: string; title: string; items: PriceItem[] }[] = [];
  for (const it of data ?? []) {
    const key = `${it.category_order}|${it.category_ru}`;
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, title: pick(it.category_ru, it.category_ky), items: [] };
      groups.push(g);
    }
    g.items.push(it);
  }

  return (
    <section id="prices" className="section section--beige">
      <div className="container">
        <div className="section-head__row">
          <SectionHead eyebrow={t.prices.eyebrow} title={t.prices.title} subtitle={t.prices.subtitle} />
          <Link to="/booking" className="btn">
            {t.common.book}
            <Icon name="arrow" size={18} className="arrow" />
          </Link>
        </div>
        {!isConfigured ? (
          <NotConfigured />
        ) : loading ? (
          <Loading />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : groups.length === 0 ? (
          <p className="muted">{t.prices.empty}</p>
        ) : (
          <div className="price-groups">
            {groups.map((g, gi) => (
              <Reveal key={g.key} delay={gi * 80}>
                <div className="card price-group">
                  <h3>{g.title}</h3>
                  <ul className="price-list">
                    {g.items.map((it) => {
                      const note = pick(it.note_ru, it.note_ky);
                      return (
                        <li key={it.id}>
                          <span className="price-list__name">
                            {pick(it.name_ru, it.name_ky)}
                            {note && <small>{note}</small>}
                          </span>
                          <span className="price-list__dots" aria-hidden="true" />
                          <span className="price-list__value">{formatAmount(it.price_from, it.price_to)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Врачи ---------------- */
export function DoctorsSection({ standalone }: { standalone?: boolean }) {
  const { t } = useI18n();
  const { doctors, loading, error, reload } = useSiteData();
  return (
    <section id="doctors" className={`section ${standalone ? 'page-top' : 'section--white'}`}>
      <div className="container">
        <SectionHead eyebrow={t.doctorsSec.eyebrow} title={t.doctorsSec.title} subtitle={t.doctorsSec.subtitle} />
        {!isConfigured ? (
          <NotConfigured />
        ) : loading ? (
          <div className="grid grid--2">
            <div className="skeleton" style={{ height: 380 }} />
            <div className="skeleton" style={{ height: 380 }} />
          </div>
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : (
          <div className="grid grid--2">
            {doctors.map((d, i) => (
              <Reveal key={d.id} delay={i * 100}>
                <DoctorCard d={d} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Отзывы ---------------- */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function ReviewsSection({ limit, standalone }: { limit?: number; standalone?: boolean }) {
  const { t, locale } = useI18n();
  const { data, loading, error, reload } = useAsync(() => (isConfigured ? fetchReviews() : Promise.resolve([])), []);
  const [formOpen, setFormOpen] = useState(Boolean(standalone));
  const reviews = data ?? [];
  const list = limit ? reviews.slice(0, limit) : reviews;
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  return (
    <section id="reviews" className={`section ${standalone ? 'page-top' : 'section--blue'}`}>
      <div className="container">
        <div className="section-head__row">
          <SectionHead eyebrow={t.reviewsSec.eyebrow} title={t.reviewsSec.title} subtitle={t.reviewsSec.subtitle} />
          {reviews.length > 0 && (
            <div className="rating-summary">
              <span className="rating-summary__value">{avg.toFixed(1)}</span>
              <div>
                <Stars value={avg} size={18} />
                <div className="muted" style={{ fontSize: 14 }}>
                  {t.reviewsSec.average} · {reviews.length} {t.reviewsSec.count}
                </div>
              </div>
            </div>
          )}
        </div>

        {!isConfigured ? (
          <NotConfigured />
        ) : loading ? (
          <Loading />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : list.length === 0 ? (
          <p className="muted">{t.reviewsSec.empty}</p>
        ) : (
          <div className="grid grid--3">
            {list.map((r, i) => (
              <Reveal key={r.id} delay={(i % 3) * 80}>
                <article className="card review" style={{ height: '100%' }}>
                  <Stars value={r.rating} />
                  <p>{r.body}</p>
                  <div className="review__author">
                    <span className="avatar">{initials(r.author_name)}</span>
                    <div>
                      <strong>{r.author_name}</strong>
                      <div className="muted" style={{ fontSize: 13 }}>
                        {new Date(r.created_at).toLocaleDateString(locale)}
                      </div>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}

        <div style={{ marginTop: 32, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {limit && reviews.length > limit && (
            <Link to="/reviews" className="btn btn--ghost">
              {t.nav.reviews}
            </Link>
          )}
          {!formOpen && isConfigured && (
            <button className="btn" onClick={() => setFormOpen(true)}>
              <Icon name="message" size={18} />
              {t.reviewsSec.write}
            </button>
          )}
        </div>
        {formOpen && isConfigured && <ReviewForm />}
      </div>
    </section>
  );
}

function ReviewForm() {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setState('sending');
    try {
      await submitReview(name, rating, body);
      setState('done');
    } catch (ex) {
      const code = errorCode(ex) as keyof typeof t.reviewsSec.errors;
      setErr(t.reviewsSec.errors[code] ?? t.common.error);
      setState('idle');
    }
  };

  if (state === 'done') {
    return (
      <div className="alert alert--success" style={{ marginTop: 24, maxWidth: 640 }}>
        <Icon name="check" size={20} />
        {t.reviewsSec.thanks}
      </div>
    );
  }

  return (
    <form className="card form-grid" style={{ marginTop: 24, padding: 28, maxWidth: 640 }} onSubmit={submit}>
      <h3>{t.reviewsSec.write}</h3>
      <div className="field">
        <span className="field__label">{t.reviewsSec.rating}</span>
        <StarsInput value={rating} onChange={setRating} />
      </div>
      <div className="field">
        <label htmlFor="rv-name">{t.reviewsSec.name}</label>
        <input id="rv-name" className="input" value={name} maxLength={60} required onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="rv-body">{t.reviewsSec.text}</label>
        <textarea
          id="rv-body"
          className="textarea"
          value={body}
          maxLength={1000}
          minLength={10}
          required
          placeholder={t.reviewsSec.textPlaceholder}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      {err && <div className="alert alert--error">{err}</div>}
      <div>
        <button className="btn" disabled={state === 'sending'}>
          {state === 'sending' ? t.common.loading : t.reviewsSec.submit}
        </button>
      </div>
    </form>
  );
}

/* ---------------- Контакты ---------------- */
export function ContactsSection({ standalone }: { standalone?: boolean }) {
  const { t, pick } = useI18n();
  const { settings, whatsappUrl } = useSiteData();
  const address = pick(settings.address_ru, settings.address_ky) || 'Проспект Чынгыза Айтматова, 73/1';
  const mapQuery = settings.map_query || 'Проспект Чынгыза Айтматова 73/1, Бишкек';
  const phone = settings.phone?.trim();
  const wa = whatsappUrl();
  const ig = settings.instagram?.replace(/^@/, '').trim();
  const hours = pick(settings.hours_ru, settings.hours_ky);
  const empty = <span className="is-empty">{t.contacts.notSpecified}</span>;

  return (
    <section id="contacts" className={`section ${standalone ? 'page-top' : 'section--white'}`}>
      <div className="container">
        <SectionHead eyebrow={t.contacts.eyebrow} title={t.contacts.title} />
        <div className="contacts">
          <div className="card contact-list">
            <div className="contact-item">
              <span className="contact-item__icon">
                <Icon name="pin" />
              </span>
              <div>
                <small>{t.contacts.address}</small>
                <span>
                  K.Clinic
                  <br />
                  {address}
                </span>
              </div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon">
                <Icon name="phone" />
              </span>
              <div>
                <small>{t.contacts.phone}</small>
                {phone ? <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a> : empty}
              </div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon">
                <Icon name="whatsapp" />
              </span>
              <div>
                <small>{t.contacts.whatsapp}</small>
                {wa ? (
                  <a href={wa} target="_blank" rel="noopener noreferrer">
                    {t.common.writeWhatsApp}
                  </a>
                ) : (
                  empty
                )}
              </div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon">
                <Icon name="instagram" />
              </span>
              <div>
                <small>{t.contacts.instagram}</small>
                {ig ? (
                  <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer">
                    @{ig}
                  </a>
                ) : (
                  empty
                )}
              </div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon">
                <Icon name="clock" />
              </span>
              <div>
                <small>{t.contacts.hours}</small>
                {hours ? <span>{hours}</span> : empty}
              </div>
            </div>
            <a
              className="btn btn--ghost"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="external" size={18} />
              {t.contacts.route}
            </a>
          </div>
          <div className="map">
            <iframe
              title="K.Clinic — Google Maps"
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=17&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </section>
  );
}
