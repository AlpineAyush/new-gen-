import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Stethoscope02Icon, UserGroupIcon, Alert02Icon, CleanIcon, Hospital01Icon, Clock01Icon, Invoice01Icon, AmbulanceIcon, Restaurant01Icon, Shield01Icon, ParkingAreaCircleIcon, ComputerIcon, FavouriteIcon, Idea01Icon, Message01Icon,
} from '@hugeicons/core-free-icons';

import { FEEDBACK_TOPICS, topicOf } from '../data/feedback.js';
import { DOCTORS, EMERGENCY } from '../data/site.js';
import { Field, Btn, Consent, CONSENT_ERR } from './ui.jsx';
import { addFeedback } from '../lib/store.js';
import { useT, useLang } from '../lib/i18n.jsx';

// only the icons the topics use (importing the whole set would add megabytes)
const Icons = { Stethoscope02Icon, UserGroupIcon, Alert02Icon, CleanIcon, Hospital01Icon, Clock01Icon, Invoice01Icon, AmbulanceIcon, Restaurant01Icon, Shield01Icon, ParkingAreaCircleIcon, ComputerIcon, FavouriteIcon, Idea01Icon, Message01Icon };

const RATINGS = ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];
const EMPTY = { rating: 0, topic: '', about: '', message: '', visitDate: '', anonymous: false, name: '', phone: '', wantsReply: false, website: '' };
const today = () => new Date().toLocaleDateString('en-CA');

function Star({ on }) {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z"
        fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export default function FeedbackDrawer({ startTopic = '' }) {
  const t = useT();
  const { lang } = useLang();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(() => ({ ...EMPTY, topic: startTopic }));
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const panel = useRef(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const topic = topicOf(f.topic);
  const tl = (x) => (lang === 'hi' ? x.hi : x.label);
  const hasContact = !f.anonymous && (f.name.trim() || f.phone);

  useEffect(() => {
    const on = (e) => {
      setOpen(true);
      if (e.detail?.topic) setF((x) => ({ ...x, topic: e.detail.topic }));
      setTimeout(() => panel.current?.querySelector('button, input, select, textarea')?.focus(), 350);
    };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('alpine:feedback', on);
    window.addEventListener('keydown', esc);
    requestAnimationFrame(() => on({ detail: {} })); // opened by the tap that loaded this panel
    return () => { window.removeEventListener('alpine:feedback', on); window.removeEventListener('keydown', esc); };
  }, []);

  const close = () => {
    setOpen(false);
    if (done) setTimeout(() => { setF(EMPTY); setAgree(false); setErr({}); setDone(null); }, 700); // fresh form next time
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.topic) er.topic = t('Choose what your feedback is about');
    if (f.message.trim().length < 10) er.message = t('Please write a little more (at least 10 characters)');
    if (!f.anonymous && f.phone && !/^[6-9]\d{9}$/.test(f.phone)) er.phone = t('Enter a valid 10-digit mobile number');
    if (!f.anonymous && f.wantsReply && !f.phone) er.phone = t('Add your mobile number so we can reply');
    if (hasContact && !agree) er.agree = t(CONSENT_ERR);
    setErr(er);
    if (Object.keys(er).length) {
      panel.current?.querySelector('.field__err, .fb__err')?.closest('fieldset, label')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    setBusy(true);
    try {
      const r = await addFeedback({
        topic: f.topic, rating: f.rating || null, message: f.message.trim(), about: f.about.trim(), visitDate: f.visitDate || null,
        anonymous: f.anonymous, name: f.anonymous ? '' : f.name.trim(), phone: f.anonymous ? '' : f.phone,
        wantsReply: !f.anonymous && f.wantsReply, consent: hasContact ? agree : false, page: pathname, website: f.website,
      });
      setDone({ id: r.id, reply: !f.anonymous && f.wantsReply });
    } catch (e2) { setErr({ send: e2.message }); } finally { setBusy(false); }
  };

  return (
    <div className={`side fb ${open ? 'is-open' : ''}`} inert={!open}>
      <div className="side__scrim" onClick={close} />
      <aside className="side__panel" role="dialog" aria-modal="true" aria-labelledby="fb-h" ref={panel}>
        <div className="row between">
          <span className="label">{t('Feedback')}</span>
          <button className="mono" onClick={close}>{t('Close')} ✕</button>
        </div>

        {done ? (
          <div className="done">
            <span className="done__tick" aria-hidden="true">✓</span>
            <p className="display d-s" id="fb-h">{t('Thank you for telling us.')}</p>
            <p className="muted">{t('Your reference is')} <b className="num">{done.id}</b>.</p>
            <p className="muted" style={{ marginTop: 8 }}>
              {done.reply ? t('Our patient relations team will call you within 2 working days.') : t('Every message is read by the hospital administration.')}
            </p>
            <Btn type="button" onClick={close} style={{ marginTop: 28 }}>{t('Close')}</Btn>
          </div>
        ) : (
          <>
            <h2 className="display d-m" id="fb-h" style={{ margin: '24px 0 10px' }}>{t('How did')} <em>{t('we do?')}</em></h2>
            <p className="muted" style={{ marginBottom: 28 }}>{t('Praise, a complaint or an idea: it goes straight to the hospital administration. You can stay anonymous.')}</p>

            <form onSubmit={submit} className="stack-m fb__form" noValidate>
              <fieldset className="fb__set">
                <legend>{t('Your overall experience')} <span className="muted">({t('optional')})</span></legend>
                <div className="fb__stars" role="radiogroup" aria-label={t('Rating')}>
                  {RATINGS.map((r, i) => (
                    <button key={r} type="button" role="radio" aria-checked={f.rating === i + 1} aria-label={`${i + 1} – ${t(r)}`}
                      className={i < f.rating ? 'is-on' : ''} onClick={() => setF((x) => ({ ...x, rating: x.rating === i + 1 ? 0 : i + 1 }))}>
                      <Star on={i < f.rating} />
                    </button>
                  ))}
                  <span className="fb__rate-l" aria-hidden="true">{f.rating ? t(RATINGS[f.rating - 1]) : ''}</span>
                </div>
              </fieldset>

              <fieldset className="fb__set">
                <legend>{t('What is it about?')}<i className="req"> *</i></legend>
                <div className="fb__topics">
                  {FEEDBACK_TOPICS.map((x) => (
                    <button key={x.key} type="button" aria-pressed={f.topic === x.key} className={`fb__topic ${x.serious ? 'is-serious' : ''}`}
                      onClick={() => setF((y) => ({ ...y, topic: x.key, about: y.topic === x.key ? y.about : '' }))}>
                      <HugeiconsIcon icon={Icons[x.icon] ?? Icons.Message01Icon} size={20} strokeWidth={1.7} aria-hidden="true" />
                      <span>{tl(x)}</span>
                    </button>
                  ))}
                </div>
                {err.topic && <em className="field__err fb__err">{err.topic}</em>}
              </fieldset>

              {topic?.serious && (
                <div className="fb__alert" role="note">
                  <b>{t('We take this very seriously.')}</b> {t('Only the hospital administrator sees this report.')}{' '}
                  {t('If someone is in danger right now, call')} <a href="tel:112" className="num">112</a> {t('or our emergency line')} <a href={`tel:${EMERGENCY[0].phone}`} className="num">{EMERGENCY[0].phone}</a>.
                </div>
              )}

              {topic?.person === 'doctor' && (
                <Field label={`${t('Which doctor?')} (${t('optional')})`}>
                  <select className="input" value={f.about} onChange={set('about')}>
                    <option value="">{t('I don’t know / prefer not to say')}</option>
                    {DOCTORS.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                  </select>
                </Field>
              )}
              {topic?.person === 'staff' && (
                <Field label={`${t('Who was it, or which ward or department?')} (${t('optional')})`}>
                  <input className="input" value={f.about} onChange={set('about')} maxLength={120} placeholder={t('e.g. night nurse, Ward 3, billing counter')} />
                </Field>
              )}

              <Field label={t('Tell us what happened')} required error={err.message}>
                <textarea className="input fb__msg" rows={5} maxLength={2000} value={f.message} onChange={set('message')}
                  placeholder={f.topic === 'compliment' ? t('Who helped you, and how?') : t('What happened, where, and roughly when?')} />
                <small className="fb__count mono" aria-hidden="true">{f.message.length}/2000</small>
              </Field>

              <Field label={`${t('Date of visit')} (${t('optional')})`}>
                <input className="input" type="date" max={today()} value={f.visitDate} onChange={set('visitDate')} />
              </Field>

              <label className="fb__switch">
                <input type="checkbox" checked={f.anonymous} onChange={set('anonymous')} />
                <span className="fb__track" aria-hidden="true" />
                <span><b>{t('Send anonymously')}</b><small>{t('We won’t know who you are, so we can’t reply.')}</small></span>
              </label>

              {!f.anonymous && (
                <div className="fb__contact">
                  <Field label={`${t('Your name')} (${t('optional')})`}><input className="input" value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} /></Field>
                  <Field label={`${t('Mobile number')} (${t('optional')})`} error={err.phone}>
                    <div className="input-prefix"><span className="num">+91</span><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF((x) => ({ ...x, phone: e.target.value.replace(/\D/g, '') }))} autoComplete="tel-national" /></div>
                  </Field>
                  <label className="fb__check">
                    <input type="checkbox" checked={f.wantsReply} onChange={set('wantsReply')} />
                    <span>{t('Please call me about this')}</span>
                  </label>
                  {hasContact && <Consent checked={agree} onChange={setAgree} error={err.agree} />}
                </div>
              )}

              {/* only bots fill this in */}
              <input className="fb__hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} name="website" />

              {err.send && <p className="field__err">{err.send}</p>}
              <Btn type="submit" block disabled={busy}>{busy ? t('Sending…') : t('Send feedback')}</Btn>
            </form>
          </>
        )}
      </aside>
    </div>
  );
}
