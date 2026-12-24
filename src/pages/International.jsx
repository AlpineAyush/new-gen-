import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { PageHero, Reveal, Btn } from '../components/ui.jsx';
import OtpLogin from '../components/OtpLogin.jsx';

const JOURNEY = [
  ['Share reports', 'Upload your medical records from your account. A specialist reviews them.'],
  ['Get an estimate', 'A written treatment plan and cost estimate within 48 hours.'],
  ['Visa & travel', 'We issue the medical visa invitation letter for you and one attendant.'],
  ['Arrive', 'Airport pickup from Jolly Grant (DED) or Delhi, and a stay near the hospital.'],
  ['Treatment', 'A coordinator and interpreter are with you through admission and discharge.'],
  ['Back home', 'Follow-ups by video consult. Reports stay in your account.'],
];

export default function International() {
  const { user } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <PageHero tone="is-ink" label="Feature 08 · International patients" index="Nepal · Bhutan · Middle East · CIS · Africa"
        lines={['Far from home,', <em key="e">not from care.</em>]}
        lede="Log in with your passport number. Your OTP arrives on WhatsApp — no Indian SIM needed." />

      <section className="section">
        <div className="wrap intl">
          <div className="intl__login">
            <div className="panel">
              <span className="label">Passport login</span>
              <h2 className="display d-m" style={{ margin: '18px 0 28px' }}>{user?.type === 'international' ? <>Welcome back, <em>{user.name}.</em></> : 'Sign in'}</h2>
              {user?.type === 'international'
                ? <div className="stack-m"><p className="muted">Passport <span className="num">{user.passport}</span></p><Btn to="/portal">Open my account</Btn></div>
                : <OtpLogin mode="passport" onDone={() => nav('/portal')} />}
            </div>
          </div>
          <div className="intl__journey">
            <span className="label">Your journey</span>
            <ol className="journey">
              {JOURNEY.map(([t, s], i) => (
                <Reveal as="li" key={t} delay={i * 60}>
                  <span className="num muted">{String(i + 1).padStart(2, '0')}</span>
                  <div><h3 className="display d-s">{t}</h3><p className="muted">{s}</p></div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="section section--paper2">
        <div className="wrap intl-facts">
          {[['Languages', 'English, Hindi, Nepali, Arabic, Russian — interpreters on request'], ['Payments', 'International cards, wire transfer, forex counter on campus'], ['Stay', 'Partner guest houses within 1 km, from $25/night'], ['Food', 'Halal, Jain, vegetarian and diabetic meal plans']].map(([t, s]) => (
            <Reveal key={t}><span className="label">{t}</span><p className="display d-s" style={{ marginTop: 16 }}>{s}</p></Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
