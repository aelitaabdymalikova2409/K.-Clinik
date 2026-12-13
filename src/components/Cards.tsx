import { useI18n } from '../i18n';
import { Link } from '../lib/router';
import type { Doctor, Service } from '../lib/types';
import { Icon } from './Icon';

export function doctorName(d: Doctor, pick: (r: string, k: string) => string) {
  return [pick(d.first_name_ru, d.first_name_ky), pick(d.last_name_ru, d.last_name_ky)].filter(Boolean).join(' ');
}

export function ServiceCard({ s }: { s: Service }) {
  const { t, pick, formatPrice } = useI18n();
  const note = pick(s.price_note_ru, s.price_note_ky);
  return (
    <article className="card service-card">
      <div className="service-card__media">
        {s.image_url ? (
          <img src={s.image_url} alt={pick(s.name_ru, s.name_ky)} loading="lazy" decoding="async" />
        ) : (
          <div className="service-card__badge">
            <Icon name={s.icon} size={38} strokeWidth={1.3} />
          </div>
        )}
      </div>
      <div className="service-card__body">
        <h3>{pick(s.name_ru, s.name_ky)}</h3>
        <p>{pick(s.description_ru, s.description_ky)}</p>
        <div className="service-card__foot">
          <span className={`price ${s.price_from === null ? 'price--muted' : ''}`}>
            {formatPrice(s.price_from)}
            {note && <small className="muted" style={{ display: 'block', fontWeight: 400 }}>{note}</small>}
          </span>
          <Link to={`/booking?service=${s.id}`} className="btn btn--sm btn--ghost">
            {t.servicesSec.bookThis}
          </Link>
        </div>
      </div>
    </article>
  );
}

export function DoctorCard({ d }: { d: Doctor }) {
  const { t, pick } = useI18n();
  const name = doctorName(d, pick);
  const rows = [
    { label: t.doctorsSec.specialization, value: pick(d.specialization_ru, d.specialization_ky) },
    { label: t.doctorsSec.experience, value: pick(d.experience_ru, d.experience_ky) },
    { label: t.doctorsSec.education, value: pick(d.education_ru, d.education_ky) },
  ];
  return (
    <article className="card doctor-card">
      <div className="doctor-card__photo">
        {d.photo_url ? (
          <img src={d.photo_url} alt={`${t.common.doctorPrefix} ${name}`} loading="lazy" decoding="async" />
        ) : (
          <Icon name="user" size={110} strokeWidth={0.8} />
        )}
      </div>
      <div className="doctor-card__body">
        <span className="doctor-card__prefix">{t.common.doctorPrefix}</span>
        <h3 className="doctor-card__name">{name}</h3>
        <dl>
          {rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd className={r.value ? '' : 'is-empty'}>{r.value || t.common.fillLater}</dd>
            </div>
          ))}
        </dl>
        {d.phone && (
          <div className="doctor-card__phone">
            <a href={`tel:${d.phone.replace(/[^\d+]/g, '')}`} className="doctor-card__tel">
              <Icon name="phone" size={18} />
              {d.phone}
            </a>
            <a
              href={`https://wa.me/${d.phone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="doctor-card__wa"
              aria-label={`WhatsApp — ${t.common.doctorPrefix} ${name}`}
            >
              <Icon name="whatsapp" size={18} />
            </a>
          </div>
        )}
        <Link to={`/booking?doctor=${d.id}`} className="btn">
          {t.doctorsSec.bookDoctor}
          <Icon name="arrow" size={18} className="arrow" />
        </Link>
      </div>
    </article>
  );
}
