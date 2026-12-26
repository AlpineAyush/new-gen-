import { openQuickSearch, QUICK_KEY } from './QuickSearch.jsx';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { EMERGENCY, SERVICES, DEPARTMENTS } from '../data/site.js';
import { Arrow } from './ui.jsx';
import { openCallback } from './CallbackDrawer.jsx';
import { useT, LangToggle } from '../lib/i18n.jsx';

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Alpine Hospital — home">
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="currentColor" />
        <path d="M5 23 L12.5 11 L17 18 L20 13.5 L27 23 Z" fill="var(--paper)" />
        <rect x="14.5" y="4" width="3" height="9" fill="var(--signal)" />
        <rect x="11.5" y="7" width="9" height="3" fill="var(--signal)" />
      </svg>
      <span className="logo__word">Alpine<em>Hospital</em></span>
    </Link>
  );
}

const NAV = [
  { to: '/services', label: 'Services', mega: 'services' },
  { to: '/treatments', label: 'Treatments', mega: 'treatments' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/health-checkups', label: 'Health checks' },
  { to: '/international', label: 'International' },
  { to: '/reports', label: 'Reports' },
];
const MORE = [{ to: '/which-doctor', label: 'Which doctor?' }, { to: '/emergency', label: 'Emergency' }, { to: '/live', label: 'Live status' }, { to: '/patients-visitors', label: 'Patients & visitors' }, { to: '/contact', label: 'Contact & map' }];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [mega, setMega] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  const t = useT();
  const { pathname } = useLocation();

  useEffect(() => { setOpen(false); setMega(null); }, [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  return (
    <>
      <div className="topbar">
        <div className="wrap topbar__in">
          <a href={`tel:${EMERGENCY[0].phone}`} className="topbar__sos">
            <span className="pulse" aria-hidden="true" />{t('24×7 Emergency')} <b className="num">{EMERGENCY[0].phone}</b>
          </a>
          <nav className="topbar__links" aria-label="Utility">
            <Link to="/live" className="link-u">{t('Live OPD queue')}</Link>
            <Link to="/which-doctor" className="link-u">{t('Which doctor?')}</Link>
            <Link to="/services/blood-bank" className="link-u">{t('Blood availability')}</Link>
            <Link to="/patients-visitors" className="link-u">{t('Patients & visitors')}</Link>
            <button onClick={openCallback} className="link-u">{t('Request a call back')}</button>
            <LangToggle />
          </nav>
        </div>
      </div>

      <header className={`header ${scrolled ? 'is-scrolled' : ''}`} onMouseLeave={() => setMega(null)}>
        <div className="wrap header__in">
          <Logo />
          <nav className="nav" aria-label="Primary">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className="nav__a" onMouseEnter={() => setMega(n.mega ?? null)} onFocus={() => setMega(n.mega ?? null)}>
                {t(n.label)}
              </NavLink>
            ))}
          </nav>
          <div className="header__cta">
            <button className="header__search" onClick={openQuickSearch} aria-label={`Search the site (${QUICK_KEY})`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              <span className="header__search-t">Search</span><kbd>{QUICK_KEY}</kbd>
            </button>
            <Link to={user ? '/portal' : '/login'} className="header__acct">
              <span className="header__avatar" aria-hidden="true">{user ? user.name?.[0]?.toUpperCase() ?? 'P' : '○'}</span>
              <span>{t(user ? 'My account' : 'Log in')}</span>
            </Link>
            <Link to="/appointment" className="btn btn--sm"><span>{t('Book appointment')}</span><Arrow /></Link>
            <button className="burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              <span /><span />
            </button>
          </div>
        </div>

        <div className={`mega ${mega ? 'is-open' : ''}`} inert={!mega}>
          <div className="wrap mega__in">
            {mega === 'services' && (
              <>
                <div className="mega__intro">
                  <span className="label">Services</span>
                  <p className="display d-s">Care that comes to you — from blood tests to air ambulance.</p>
                </div>
                <ul className="mega__list">
                  {SERVICES.map((s) => (
                    <li key={s.slug}><Link to={`/services/${s.slug}`}><span className="num muted">{s.no}</span>{t(s.title)}<Arrow /></Link></li>
                  ))}
                </ul>
              </>
            )}
            {mega === 'treatments' && (
              <>
                <div className="mega__intro">
                  <span className="label">Centres of excellence</span>
                  <p className="display d-s">Eight specialities. One record. No running between buildings.</p>
                </div>
                <ul className="mega__list mega__list--2">
                  {DEPARTMENTS.map((d, i) => (
                    <li key={d.slug}><Link to={`/treatments/${d.slug}`}><span className="num muted">{String(i + 1).padStart(2, '0')}</span>{t(d.name)}<Arrow /></Link></li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </header>

      <div className={`drawer-nav ${open ? 'is-open' : ''}`} inert={!open}>
        <div className="wrap drawer-nav__in">
          <ul>
            {[...NAV, ...MORE].map((n, i) => (
              <li key={n.to} style={{ transitionDelay: `${80 + i * 40}ms` }}>
                <Link to={n.to}><span className="num">{String(i + 1).padStart(2, '0')}</span>{t(n.label)}</Link>
              </li>
            ))}
          </ul>
          <div className="drawer-nav__foot">
            <LangToggle className="lang--drawer" />
            <Link to="/appointment" className="btn btn--light btn--block"><span>{t('Book appointment')}</span><Arrow /></Link>
            <a href={`tel:${EMERGENCY[0].phone}`} className="btn btn--signal btn--block"><span>{t('Call emergency')}</span><Arrow /></a>
          </div>
        </div>
      </div>
    </>
  );
}
