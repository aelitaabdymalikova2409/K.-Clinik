import { useEffect, useState } from 'react';
import { useI18n, type Lang } from '../i18n';
import { Link, useRouter } from '../lib/router';
import { Icon } from './Icon';
import { Logo } from './Logo';

export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  const opts: { code: Lang; label: string }[] = [
    { code: 'ru', label: 'RU' },
    { code: 'ky', label: 'KG' },
  ];
  return (
    <div className="lang-switch" role="group" aria-label={t.nav.language}>
      {opts.map((o) => (
        <button
          key={o.code}
          type="button"
          className={lang === o.code ? 'is-active' : ''}
          aria-pressed={lang === o.code}
          onClick={() => setLang(o.code)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const { t } = useI18n();
  const { pathname } = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { to: '/services', label: t.nav.services },
    { to: '/services#prices', label: t.prices.eyebrow },
    { to: '/doctors', label: t.nav.doctors },
    { to: '/reviews', label: t.nav.reviews },
    { to: '/contacts', label: t.nav.contacts },
    { to: '/my-booking', label: t.nav.myBooking },
  ];

  return (
    <>
      <header className={`header ${scrolled ? 'is-scrolled' : ''} ${pathname !== '/' ? 'is-solid' : ''}`}>
        <div className="container header__inner">
          <Link to="/" aria-label="K.Clinic">
            <Logo size={38} />
          </Link>
          <nav className="nav" aria-label="Main">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className={pathname === l.to ? 'is-active' : ''}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="header__actions">
            <LangSwitch />
            <Link to="/booking" className="btn btn--sm">
              {t.nav.book}
            </Link>
            <button className="burger" aria-label={t.nav.menu} aria-expanded={open} onClick={() => setOpen(true)}>
              <Icon name="menu" />
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-menu ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <div className="mobile-menu__top">
          <Logo size={36} />
          <button className="burger" style={{ display: 'inline-flex' }} aria-label={t.common.close} onClick={() => setOpen(false)}>
            <Icon name="close" />
          </button>
        </div>
        <nav>
          <Link to="/">{t.nav.home}</Link>
          {links.map((l) => (
            <Link key={l.to} to={l.to}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="mobile-menu__bottom">
          <LangSwitch />
          <Link to="/booking" className="btn btn--block">
            {t.common.book}
          </Link>
        </div>
      </div>
    </>
  );
}
