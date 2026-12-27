import { HugeiconsIcon } from '@hugeicons/react';
import { WhatsappIcon, InstagramIcon } from '@hugeicons/core-free-icons';
import { HOSPITAL } from '../data/site.js';
import { useLang } from '../lib/i18n.jsx';

// Floating buttons, bottom-left (the SOS button is bottom-right): WhatsApp help desk
// (first message already typed) and, below it, the hospital's Instagram.
const TEXT = {
  en: { label: 'Need help? Chat on WhatsApp', msg: 'Hello Alpine Hospital, I need some help.', ig: 'Follow us on Instagram' },
  hi: { label: 'मदद चाहिए? WhatsApp पर बात करें', msg: 'नमस्ते Alpine Hospital, मुझे थोड़ी मदद चाहिए।', ig: 'Instagram पर फ़ॉलो करें' },
};

export default function WhatsAppHelp() {
  const { lang } = useLang();
  const t = TEXT[lang] ?? TEXT.en;
  const href = `https://wa.me/${HOSPITAL.helpWhatsapp}?text=${encodeURIComponent(t.msg)}`;
  return (
    <div className="help-dock">
      <a className="wa-help" href={href} target="_blank" rel="noopener noreferrer" aria-label={t.label}>
        <span className="wa-help__icon" aria-hidden="true"><HugeiconsIcon icon={WhatsappIcon} size={24} strokeWidth={1.8} /></span>
        <span className="wa-help__text">{t.label}</span>
      </a>
      <a className="ig-help" href={HOSPITAL.instagram} target="_blank" rel="noopener noreferrer" aria-label={`${t.ig}, ${HOSPITAL.instagramHandle}`} title={`${t.ig} · ${HOSPITAL.instagramHandle}`}>
        <HugeiconsIcon icon={InstagramIcon} size={24} strokeWidth={1.8} aria-hidden="true" />
      </a>
    </div>
  );
}
