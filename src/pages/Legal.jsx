import { Link } from 'react-router-dom';
import { HOSPITAL } from '../data/site.js';
import { PageHero } from '../components/ui.jsx';
import NotFound from './NotFound.jsx';

// DRAFT TEXT for the demo. It must be reviewed by the hospital's legal team
// before launch (DPDP Act 2023, Clinical Establishments Act, NABH standards).
const UPDATED = '23 December 2026';

const DOCS = {
  privacy: {
    label: 'Privacy policy',
    title: ['How we look after', 'your data.'],
    lede: 'Your health information is sensitive. This page explains what we collect, why, who sees it, and how you stay in control.',
    sections: [
      ['What we collect', [
        'Contact details you give us: name, mobile number, WhatsApp number, email and address.',
        'Booking details: the patient, doctor, date and reason for visit.',
        'For international patients, your passport number, used only to identify you.',
        'Medical records the hospital creates during your care, such as lab reports, prescriptions and discharge summaries.',
        'Basic technical data (device, browser, pages visited) to keep the website secure and working.',
      ]],
      ['Why we use it', [
        'To book, confirm and remind you about appointments and home services.',
        'To verify it is really you, with a one-time code (OTP), before showing reports.',
        'To call you back when you ask us to, and to reach you in an emergency.',
        'To meet legal duties, such as keeping medical records for the period the law requires.',
        'We never sell your data, and we do not use your health information for advertising.',
      ]],
      ['Your consent', [
        'We ask for your consent on each form before using your details. You can withdraw it at any time by writing to us; withdrawal does not affect care already given.',
        'If you book for someone else, you confirm you have their permission to share their details.',
      ]],
      ['Who can see it', [
        'Only the doctors, nurses and staff involved in your care, on a need-to-know basis.',
        'Service providers who help us run the website, SMS and WhatsApp messages and payments, under contracts that require them to protect your data.',
        'Your insurer or TPA, only when you ask us to process a claim.',
        'Government authorities, only where the law requires it.',
      ]],
      ['How long we keep it', [
        'Medical records are kept for the period required by law. Call-back and enquiry details are deleted after 12 months unless they became part of your care.',
      ]],
      ['Your rights', [
        'You can ask to see, correct or update your personal data, ask for it to be erased where the law allows, and nominate someone to act for you.',
        `Contact our Grievance Officer at ${HOSPITAL.email} or ${HOSPITAL.phone}. We reply within 7 working days.`,
      ]],
    ],
  },
  terms: {
    label: 'Terms of use',
    title: ['Terms of', 'using this site.'],
    lede: 'The rules for using the Alpine Hospital website and online services.',
    sections: [
      ['Not for emergencies', [
        'Online forms are not monitored second by second. In an emergency, call one of our emergency numbers or go to the nearest emergency department.',
      ]],
      ['Medical information', [
        'Content on this site, including the "Which doctor should I see?" helper, is general information. It is not a diagnosis and does not replace a consultation with a doctor.',
      ]],
      ['Appointments', [
        'Bookings depend on the doctor being available. We may need to reschedule; we will tell you as early as we can.',
        'You can cancel free of charge up to 2 hours before your slot from your account.',
        'Fees shown online are consultation fees. Tests, procedures and medicines are charged separately.',
      ]],
      ['Your account', [
        'Your mobile number (or passport number for international patients) is your login. Do not share the one-time codes we send you.',
        'Give correct details. Wrong information can delay your care.',
      ]],
      ['Payments and refunds', [
        'Online payments are processed by a licensed payment gateway. Eligible refunds go back to the original payment method within 7 to 10 working days.',
      ]],
      ['Changes', [
        'We may update these terms. The date at the top shows the latest version.',
      ]],
    ],
  },
  'patient-rights': {
    label: 'Patient rights and responsibilities',
    title: ['Your rights', 'as our patient.'],
    lede: 'Every patient and family member at Alpine Hospital can expect the following, as set out by NABH and the Charter of Patients\u2019 Rights.',
    sections: [
      ['Your rights', [
        'To be treated with dignity and respect, without discrimination of any kind.',
        'To know the name and role of the doctors and staff caring for you.',
        'To clear information about your condition, treatment options, risks and expected costs, in a language you understand.',
        'To give or refuse consent for treatment, and to ask for a second opinion.',
        'To privacy during examination and confidentiality of your records.',
        'To get copies of your medical records and an itemised bill.',
        'To raise a complaint and have it looked into without it affecting your care.',
      ]],
      ['Your responsibilities', [
        'Give complete and honest information about your health and medicines.',
        'Follow the treatment plan you agreed to, or tell your doctor if you cannot.',
        'Respect other patients\u2019 privacy, staff, and hospital property.',
        'Settle bills on time, or speak to the billing desk about options.',
      ]],
      ['Complaints', [
        `Speak to any staff member, the Patient Relations desk at the main lobby, or write to ${HOSPITAL.email}. We acknowledge complaints within 24 hours.`,
      ]],
    ],
  },
};

export default function Legal({ doc }) {
  const d = DOCS[doc];
  if (!d) return <NotFound />;
  return (
    <>
      <PageHero label={d.label} index={`Last updated ${UPDATED}`} lines={[d.title[0], <em key="e">{d.title[1]}</em>]} lede={d.lede} />
      <section className="section--tight">
        <div className="wrap legal">
          <nav className="legal__nav" aria-label="Legal pages">
            {Object.entries(DOCS).map(([k, v]) => (
              <Link key={k} to={`/${k}`} className={`chip ${k === doc ? 'is-active' : ''}`}>{v.label}</Link>
            ))}
          </nav>
          <div className="legal__body">
            {d.sections.map(([h, items], i) => (
              <section key={h}>
                <h2 className="display d-s"><span className="num muted">{String(i + 1).padStart(2, '0')}</span>{h}</h2>
                <ul>{items.map((t) => <li key={t}>{t}</li>)}</ul>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
