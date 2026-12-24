import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PHOTOS, img, EMERGENCY } from '../data/site.js';
import { Logo } from '../components/Header.jsx';
import OtpLogin from '../components/OtpLogin.jsx';
import { useAuth } from '../lib/auth.jsx';
import { GOOGLE_CLIENT_ID, googleExchange, renderGoogleButton } from '../lib/authApi.js';

const SLIDES = [
  { photo: PHOTOS.mountains, title: 'Care that feels close to home.', sub: 'Trusted by families across Uttarakhand.' },
  { photo: PHOTOS.heroConsult, title: 'Your reports, on your phone.', sub: 'Lab results the moment they’re ready.' },
  { photo: PHOTOS.lobby, title: 'Book in under a minute.', sub: 'For yourself, or someone you care for.' },
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function Login() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/portal';
  const { user } = useAuth();
  const [tab, setTab] = useState('phone');
  const [slide, setSlide] = useState(0);
  const [gLink, setGLink] = useState(null); // Google signed in, mobile still to verify
  const [gBusy, setGBusy] = useState(false);
  const [gErr, setGErr] = useState('');
  const gRef = useRef(null);

  useEffect(() => { const id = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 5500); return () => clearInterval(id); }, []);
  useEffect(() => { document.title = 'Log in · Alpine Hospital'; return () => { document.title = 'Alpine Hospital — Dehradun'; }; }, []);

  const onGoogle = async (credential) => {
    setGBusy(true); setGErr('');
    try {
      const r = await googleExchange(credential);
      if (r.needsPhone || !r.user.phone) setGLink({ token: r.token, user: r.user });
      else { login(r); }
    } catch (e) { setGErr(e.message); } finally { setGBusy(false); }
  };
  const { login: doLogin } = useAuth();
  const login = (r) => { doLogin({ ...r.user, token: r.token }); nav(next); };

  // With a real client ID, Google's official button is rendered into gRef.
  useEffect(() => {
    if (GOOGLE_CLIENT_ID && !gLink) renderGoogleButton(gRef.current, onGoogle).catch((e) => setGErr(e.message));
  }, [gLink]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="auth">
      <aside className="auth__art" aria-hidden="true">
        {SLIDES.map((s, i) => (
          <img key={i} className={i === slide ? 'is-on' : ''} src={img(s.photo, 1100, 1400)} alt="" />
        ))}
        <div className="auth__art-top">
          <Logo />
          <Link to="/" className="auth__back" tabIndex={-1}>Back to website <span>→</span></Link>
        </div>
        <div className="auth__art-copy">
          <p className="auth__slide" key={slide}><b>{SLIDES[slide].title}</b><span>{SLIDES[slide].sub}</span></p>
          <div className="auth__dots">{SLIDES.map((_, i) => <i key={i} className={i === slide ? 'is-on' : ''} />)}</div>
        </div>
      </aside>

      <main className="auth__main">
        <div className="auth__mtop"><Logo /><Link to="/" className="link-u">Back to website</Link></div>
        <div className="auth__box">
          {user && !gLink ? (
            <>
              <h1 className="auth__h">You’re signed in.</h1>
              <p className="auth__sub">Signed in as <b>{user.name}</b>.</p>
              <Link to={next} className="btn btn--block"><span>Continue</span></Link>
            </>
          ) : gLink ? (
            <>
              <h1 className="auth__h">One more step.</h1>
              <p className="auth__sub">Hi {gLink.user.name.split(' ')[0]}, verify your mobile number. We send appointment updates and report alerts to it.</p>
              <OtpLogin link={gLink} onDone={() => nav(next)} compact />
              <button type="button" className="link-u auth__alt" onClick={() => setGLink(null)}>Use a different account</button>
            </>
          ) : (
            <>
              <h1 className="auth__h">Welcome back.</h1>
              <p className="auth__sub">No password needed. We’ll send a one-time code. New here? The same steps create your account.</p>

              <div className="auth__tabs" role="tablist">
                <button role="tab" aria-selected={tab === 'phone'} onClick={() => setTab('phone')}>Mobile number</button>
                <button role="tab" aria-selected={tab === 'passport'} onClick={() => setTab('passport')}>International · Passport</button>
              </div>

              <OtpLogin key={tab} mode={tab} onDone={() => nav(next)} compact />

              <div className="auth__or"><span>or continue with</span></div>
              {GOOGLE_CLIENT_ID
                ? <div ref={gRef} className="auth__gsi" />
                : <button type="button" className="auth__google" onClick={() => onGoogle('demo')} disabled={gBusy}><GoogleIcon />{gBusy ? 'Connecting…' : 'Continue with Google'}</button>}
              {gErr && <p className="field__err" role="alert">{gErr}</p>}

              <p className="auth__fine">By continuing you agree to our <Link to="/terms" className="link-u">Terms</Link> and <Link to="/privacy" className="link-u">Privacy policy</Link>.</p>
            </>
          )}
        </div>
        <p className="auth__em">Medical emergency? Call <a href={`tel:${EMERGENCY[0].phone}`} className="num">{EMERGENCY[0].phone}</a>. Don’t wait to log in.</p>
      </main>
    </div>
  );
}
