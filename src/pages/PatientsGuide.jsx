import { useState } from 'react';
import { INSURERS, DEPARTMENTS } from '../data/site.js';
import { PageHero, Reveal, Field, Btn } from '../components/ui.jsx';

const ESTIMATES = {
  'Knee replacement (one knee)': [180000, 260000], 'Angioplasty (1 stent)': [160000, 240000], 'Normal delivery': [35000, 55000],
  'C-section delivery': [65000, 95000], 'Gall bladder (laparoscopic)': [70000, 110000], 'Kidney stone (RIRS)': [80000, 130000],
  'Cataract surgery': [25000, 60000], 'Robotic prostatectomy': [350000, 480000],
};

export default function PatientsGuide() {
  const [proc, setProc] = useState(Object.keys(ESTIMATES)[0]);
  const [room, setRoom] = useState(1);
  const [ins, setIns] = useState(false);
  const [lo, hi] = ESTIMATES[proc].map((v) => Math.round(v * room));
  const [paid, setPaid] = useState(false);

  return (
    <>
      <PageHero label="Patients & visitors" index="Insurance · Billing · Visiting" lines={['Before you', <em key="e">come in.</em>]}
        lede="Everything practical — what it may cost, which insurance we accept, when to visit, and how to pay a bill online." />

      <section className="section">
        <div className="wrap two-col">
          <div>
            <span className="label">Cost estimator</span>
            <h2 className="display d-m" style={{ marginTop: 20 }}>What will it cost?</h2>
            <p className="muted" style={{ marginTop: 12 }}>Indicative range for Dehradun, including stay, OT and medicines. Final cost depends on the doctor's plan.</p>
          </div>
          <div className="panel stack-m">
            <Field label="Procedure"><select className="input" value={proc} onChange={(e) => setProc(e.target.value)}>{Object.keys(ESTIMATES).map((p) => <option key={p}>{p}</option>)}</select></Field>
            <div><span className="field"><span>Room category</span></span><div className="row" style={{ marginTop: 12 }}>
              {[['General ward', 0.85], ['Twin sharing', 1], ['Private', 1.25], ['Suite', 1.6]].map(([n, m]) => <button key={n} className="chip" aria-pressed={room === m} onClick={() => setRoom(m)}>{n}</button>)}
            </div></div>
            <label className="row"><input type="checkbox" checked={ins} onChange={(e) => setIns(e.target.checked)} /> I have health insurance / CGHS / Ayushman card</label>
            <div className="estimate">
              <span className="mono muted">Estimated</span>
              <p className="display d-l num">₹{(lo / 1000).toFixed(0)}k – ₹{(hi / 1000).toFixed(0)}k</p>
              {ins && <p className="mono">Cashless may apply — our TPA desk will confirm your coverage.</p>}
            </div>
          </div>
        </div>
      </section>

      <section className="section section--paper2">
        <div className="wrap">
          <div className="sec-head"><div className="sec-head__meta"><span className="label">Insurance & TPA</span></div><h2 className="display d-l">Cashless <em>with</em></h2></div>
          <ul className="insurers">{INSURERS.map((n, i) => <Reveal as="li" key={n} delay={i * 30}>{n}</Reveal>)}</ul>
        </div>
      </section>

      <section className="section">
        <div className="wrap two-col">
          <div>
            <span className="label">Pay a bill</span>
            <h2 className="display d-m" style={{ marginTop: 20 }}>Pay online.</h2>
            <p className="muted" style={{ marginTop: 12 }}>UPI, cards and net banking. Receipt by SMS and in your account.</p>
          </div>
          <div className="panel">
            {paid ? <p className="display d-s">Phase 2 connects this to the payment gateway (Razorpay / PayU). Bill lookup works then.</p> : (
              <form className="form-grid" onSubmit={(e) => { e.preventDefault(); setPaid(true); }}>
                <Field label="UHID / bill number" required><input className="input" required /></Field>
                <Field label="Registered mobile" required><input className="input" inputMode="numeric" maxLength={10} required /></Field>
                <div className="full"><Btn type="submit">Find my bill</Btn></div>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="section section--ink">
        <div className="wrap visit">
          {[['Visiting hours', 'Wards: 11 AM – 1 PM and 5 – 7 PM. ICU: one visitor, 5 – 5:30 PM.'], ['Visitor passes', 'Two passes per patient, issued at the front desk with ID.'], ['What to bring', 'Photo ID, old prescriptions and reports, insurance card, list of medicines.'], ['Facilities', 'Pharmacy 24×7, cafeteria, ATM, prayer room, free Wi-Fi, wheelchair at every gate.'], ['Accessibility', 'Ramps and lifts in every block, accessible toilets, sign-language help on request.'], ['Feedback', `Tell us how we did: ${DEPARTMENTS.length} departments, one patient-relations desk.`]].map(([t, s], i) => (
            <Reveal key={t} delay={i * 50}><span className="label">{t}</span><p style={{ marginTop: 14, fontSize: 17 }}>{s}</p></Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
