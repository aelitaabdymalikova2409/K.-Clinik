import { useI18n } from '../i18n';
import { Link } from '../lib/router';
import { useSiteData } from '../lib/siteData';
import { Logo } from './Logo';

export function Footer() {
  const { t, pick } = useI18n();
  const { settings } = useSiteData();
  const phone = settings.phone?.trim();
  const ig = settings.instagram?.replace(/^@/, '').trim();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Logo light size={40} />
            <p style={{ marginTop: 18, maxWidth: 340 }}>{t.footer.tagline}</p>
          </div>
          <div>
            <h4>K.Clinic</h4>
            <ul>
              <li>
                <Link to="/services">{t.nav.services}</Link>
              </li>
              <li>
                <Link to="/doctors">{t.nav.doctors}</Link>
              </li>
              <li>
                <Link to="/reviews">{t.nav.reviews}</Link>
              </li>
              <li>
                <Link to="/my-booking">{t.nav.myBooking}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>{t.nav.contacts}</h4>
            <ul>
              <li>{pick(settings.address_ru, settings.address_ky) || 'Проспект Чынгыза Айтматова, 73/1'}</li>
              {phone && (
                <li>
                  <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>
                </li>
              )}
              {ig && (
                <li>
                  <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer">
                    @{ig}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          <span>
            © {new Date().getFullYear()} K.Clinic. {t.footer.rights}
          </span>
          <Link to="/admin">{t.footer.admin}</Link>
        </div>
      </div>
    </footer>
  );
}

export function WhatsAppFab() {
  const { t } = useI18n();
  const { whatsappUrl } = useSiteData();
  const url = whatsappUrl();
  if (!url) return null;
  return (
    <a className="wa-fab" href={url} target="_blank" rel="noopener noreferrer" aria-label={t.common.writeWhatsApp}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.4A9.9 9.9 0 1 0 12.04 2zm5.8 14.1c-.25.7-1.45 1.33-2 1.38-.52.05-1 .24-3.38-.7-2.86-1.13-4.67-4.06-4.8-4.25-.14-.19-1.15-1.53-1.15-2.92 0-1.4.73-2.08.99-2.36.26-.28.57-.35.76-.35l.55.01c.17 0 .41-.07.64.49.24.57.8 1.97.88 2.11.07.14.12.31.02.5-.1.19-.14.31-.28.47-.14.17-.3.37-.43.5-.14.14-.29.3-.13.58.17.28.74 1.22 1.58 1.97 1.09.97 2 1.27 2.29 1.41.28.14.45.12.61-.07.17-.19.71-.83.9-1.11.19-.28.38-.24.64-.14.26.09 1.66.78 1.94.93.28.14.47.21.54.33.07.12.07.68-.17 1.37z" />
      </svg>
    </a>
  );
}
