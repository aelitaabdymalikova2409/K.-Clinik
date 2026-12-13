import { useI18n } from '../i18n';
import { usePageMeta } from '../lib/hooks';
import { Link } from '../lib/router';
import { ContactsSection, DoctorsSection, PriceListSection, ReviewsSection, ServicesSection } from './sections';

export function ServicesPage() {
  const { t } = useI18n();
  usePageMeta(`${t.nav.services} — K.Clinic`, t.meta.description);
  return (
    <div className="page-enter">
      <ServicesSection standalone />
      <PriceListSection />
    </div>
  );
}

export function DoctorsPage() {
  const { t } = useI18n();
  usePageMeta(`${t.doctorsSec.title} — K.Clinic`, t.doctorsSec.subtitle);
  return (
    <div className="page-enter">
      <DoctorsSection standalone />
    </div>
  );
}

export function ReviewsPage() {
  const { t } = useI18n();
  usePageMeta(`${t.nav.reviews} — K.Clinic`, t.reviewsSec.subtitle);
  return (
    <div className="page-enter">
      <ReviewsSection standalone />
    </div>
  );
}

export function ContactsPage() {
  const { t } = useI18n();
  usePageMeta(`${t.nav.contacts} — K.Clinic`, 'K.Clinic — Проспект Чынгыза Айтматова, 73/1');
  return (
    <div className="page-enter">
      <ContactsSection standalone />
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useI18n();
  usePageMeta(`${t.notFound.title} — K.Clinic`);
  return (
    <section className="section page-top">
      <div className="container" style={{ textAlign: 'center', maxWidth: 560 }}>
        <div className="display" style={{ fontSize: 120, color: 'var(--blue-200)', lineHeight: 1 }}>
          404
        </div>
        <h1 style={{ fontSize: 44 }}>{t.notFound.title}</h1>
        <p className="lead">{t.notFound.text}</p>
        <Link to="/" className="btn" style={{ marginTop: 24 }}>
          {t.notFound.home}
        </Link>
      </div>
    </section>
  );
}
