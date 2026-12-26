import { useState } from 'react';
import { Field, Btn, OtpInput, Consent, Captcha, CONSENT_ERR } from './ui.jsx';
import { useCountdown } from '../lib/hooks.js';
import { useAuth } from '../lib/auth.jsx';
import { sendOtp, verifyOtp, linkPhone, DEMO } from '../lib/authApi.js';

const CODES = ['+977', '+975', '+880', '+94', '+971', '+966', '+968', '+7', '+44', '+1', '+61', '+93', '+234', '+254'];

/**
 * Two-step OTP sign-in, talking to lib/authApi.js.
 * mode="phone"    → Indian mobile, code by SMS
 * mode="passport" → passport no. + WhatsApp number (international)
 * link={ token, user } → after Google sign-in: verify a mobile and attach it to that account
 */
export default function OtpLogin({ mode = 'phone', onDone, link, compact }) {
  const { login } = useAuth();
  const intl = mode === 'passport';
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: link?.user?.name ?? '', phone: '', passport: '', country: '+977', wa: '' });
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(!!link);
  const [requestId, setRequestId] = useState(null);
  // each captcha works once (right or wrong), so a new one is loaded after every send
  const [captchaOk, setCaptchaOk] = useState(false);
  const [captcha, setCaptcha] = useState({});
  const [captchaKey, setCaptchaKey] = useState(0);
  const [left, restart] = useCountdown(30);
  const target = intl ? `${f.country} ${f.wa}` : `+91 ${f.phone}`;

  const request = async () => {
    setBusy(true); setErr('');
    try {
      const r = await sendOtp({ channel: intl ? 'whatsapp' : 'sms', countryCode: intl ? f.country.replace('+', '') : '91', number: intl ? f.wa : f.phone, passport: intl ? f.passport.toUpperCase() : undefined, captchaToken: captcha.token, captchaAnswer: captcha.answer });
      setRequestId(r.requestId); setStep(1); setOtp(''); restart(r.resendAfter);
    } catch (e) { setErr(e.message); } finally { setBusy(false); setCaptchaKey((k) => k + 1); }
  };

  const send = (e) => {
    e.preventDefault();
    if (intl) {
      if (!/^[A-Z0-9]{6,9}$/i.test(f.passport)) return setErr('Enter a valid passport number (6–9 letters/digits)');
      if (!/^\d{6,14}$/.test(f.wa)) return setErr('Enter your WhatsApp number');
    } else if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr('Enter a valid 10-digit mobile number');
    if (!captchaOk) return setErr(DEMO ? 'Captcha does not match. Try again or tap “New”.' : 'Solve the sum in the captcha');
    if (!agree) return setErr(CONSENT_ERR);
    request();
  };

  const verify = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return setErr('Enter the 6-digit code');
    setBusy(true); setErr('');
    const profile = intl
      ? { name: f.name || 'Guest', passport: f.passport.toUpperCase(), phone: target, type: 'international' }
      : { ...(link?.user ?? {}), name: f.name || link?.user?.name || 'Patient', phone: f.phone, type: 'patient' };
    try {
      const r = link ? await linkPhone({ requestId, code: otp, token: link.token, profile }) : await verifyOtp({ requestId, code: otp, profile });
      // the server sends the saved account (10-digit phone for India); demo mode echoes the profile
      login({ ...profile, ...r.user, name: r.user?.name || profile.name, phone: r.user?.phone || profile.phone, picture: link?.user?.picture, token: link?.token ?? r.token });
      onDone?.(r.user);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  if (step === 0) return (
    <form onSubmit={send} className={compact ? 'stack-s' : 'stack-m'} noValidate>
      <Field label="Your name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></Field>
      {intl ? (
        <>
          <Field label="Passport number" required><input className="input" style={{ textTransform: 'uppercase' }} value={f.passport} onChange={(e) => setF({ ...f, passport: e.target.value.replace(/\s/g, '') })} /></Field>
          <Field label="WhatsApp number" required>
            <div className="input-prefix">
              <select className="input" style={{ width: 96, border: 0 }} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} aria-label="Country code">
                {CODES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input className="input" inputMode="numeric" value={f.wa} onChange={(e) => setF({ ...f, wa: e.target.value.replace(/\D/g, '') })} aria-label="WhatsApp number" autoComplete="tel-national" />
            </div>
          </Field>
        </>
      ) : (
        <Field label="Mobile number" required>
          <div className="input-prefix"><span className="num">+91</span><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} autoComplete="tel-national" /></div>
        </Field>
      )}
      <div className="field"><span>Captcha<i> *</i></span><Captcha onValid={setCaptchaOk} onChange={setCaptcha} reload={captchaKey} /></div>
      {!link && <Consent checked={agree} onChange={setAgree} />}
      {err && <p className="field__err" role="alert">{err}</p>}
      <Btn type="submit" block disabled={busy}>{busy ? 'Sending…' : intl ? 'Send OTP on WhatsApp' : 'Send OTP'}</Btn>
    </form>
  );

  return (
    <form onSubmit={verify} className={compact ? 'stack-s' : 'stack-m'} noValidate>
      <p>Enter the 6-digit code sent {intl ? 'on WhatsApp to' : 'by SMS to'} <b className="num">{target}</b>. <button type="button" className="link-u" onClick={() => { setStep(0); setOtp(''); setErr(''); }}>Change</button></p>
      <OtpInput value={otp} onChange={setOtp} />
      {DEMO && <p className="muted" style={{ fontSize: 12.5 }}>Demo mode: any 6 digits work until the OTP API is connected.</p>}
      {err && <p className="field__err" role="alert">{err}</p>}
      <Btn type="submit" block disabled={busy}>{busy ? 'Checking…' : link ? 'Verify mobile' : 'Verify & continue'}</Btn>
      <button type="button" className="link-u" disabled={left > 0 || busy} onClick={DEMO ? request : () => { setStep(0); setErr('Solve the new sum to get a fresh code.'); }} style={{ opacity: left ? .5 : 1, alignSelf: 'center', fontSize: 14 }}>
        {left ? `Resend code in ${left}s` : 'Resend code'}
      </button>
    </form>
  );
}
