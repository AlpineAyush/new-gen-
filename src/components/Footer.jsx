import { Link } from 'react-router-dom';
import { HOSPITAL, EMERGENCY, SERVICES, DEPARTMENTS } from '../data/site.js';
import { HugeiconsIcon } from '@hugeicons/react';
import { InstagramIcon } from '@hugeicons/core-free-icons';
import { Ridge } from './ui.jsx';
import { useT } from '../lib/i18n.jsx';

export default function Footer() {
  const t = useT();
  return (
    <footer className="footer">
      <Ridge className="footer__ridge" />
      <div className="wrap">
        <div className="footer__big">
          <p className="display d-l">Healing, <em>in the</em><br />shadow of the hills.</p>
          <Link to="/appointment" className="btn btn--light"><span>Book an appointment</span><svg className="arrow" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M1 8h13M9 3l5 5-5 5" stroke="currentColor" strokeWidth="1.4" /></svg></Link>
        </div>

        <div className="footer__cols">
          <div>
            <h4 className="label">Visit</h4>
            <p>{HOSPITAL.address}</p>
            <p className="muted">OPD Mon–Sat, 8:00 AM – 8:00 PM</p>
            <Link to="/contact" className="link-u">Directions & map →</Link>
            <a className="footer__ig" href={HOSPITAL.instagram} target="_blank" rel="noopener noreferrer" aria-label={`Follow us on Instagram, ${HOSPITAL.instagramHandle}`}>
              <span className="footer__ig-icon" aria-hidden="true"><HugeiconsIcon icon={InstagramIcon} size={22} strokeWidth={1.8} /></span>
              <span><b>Follow us on Instagram</b><span className="footer__ig-h">{HOSPITAL.instagramHandle}</span></span>
            </a>
          </div>
          <div>
            <h4 className="label">Emergency, 24×7</h4>
            <ul>
              {EMERGENCY.map((e) => (
                <li key={e.phone} className="footer__em"><span>{e.area}</span><a href={`tel:${e.phone}`} className="num link-u">{e.phone}</a></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="label">Services</h4>
            <ul>{SERVICES.map((s) => <li key={s.slug}><Link className="link-u" to={`/services/${s.slug}`}>{s.title}</Link></li>)}</ul>
          </div>
          <div>
            <h4 className="label">Treatments</h4>
            <ul>{DEPARTMENTS.map((d) => <li key={d.slug}><Link className="link-u" to={`/treatments/${d.slug}`}>{d.name}</Link></li>)}</ul>
          </div>
          <div>
            <h4 className="label">Patients</h4>
            <ul>
              <li><Link className="link-u" to="/reports">Download reports</Link></li>
              <li><Link className="link-u" to="/live">Live OPD queue</Link></li>
              <li><Link className="link-u" to="/health-checkups">Health checkups</Link></li>
              <li><Link className="link-u" to="/patients-visitors">Insurance & billing</Link></li>
              <li><Link className="link-u" to="/international">International patients</Link></li>
              <li><Link className="link-u" to="/portal">Patient portal</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer__base">
          <span className="mono">© {new Date().getFullYear()} {HOSPITAL.name}, {HOSPITAL.city}</span>
          <span className="mono">NABH · NABL · Ayushman Bharat empanelled</span>
          <span className="mono"><Link className="link-u" to="/privacy">{t('Privacy')}</Link> · <Link className="link-u" to="/terms">{t('Terms')}</Link> · <Link className="link-u" to="/patient-rights">{t('Patient rights')}</Link> · <Link className="link-u" to="/admin">Staff login</Link></span>
        </div>
      </div>
    </footer>
  );
}
