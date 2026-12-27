import { HugeiconsIcon } from '@hugeicons/react';
import { WhatsappIcon } from '@hugeicons/core-free-icons';
import { HOSPITAL } from '../data/site.js';
import { useLang } from '../lib/i18n.jsx';

// Floating "need help?" button (bottom-left; the SOS button is bottom-right).
// Opens a WhatsApp chat with the hospital's help desk, with a first message already typed.
const TEXT = {
  en: { label: 'Need help? Chat on WhatsApp', short: 'Help', msg: 'Hello Alpine Hospital, I need some help.' },
  hi: { label: 'मदद चाहिए? WhatsApp पर बात करें', short: 'मदद', msg: 'नमस्ते Alpine Hospital, मुझे थोड़ी मदद चाहिए।' },
};

export default function WhatsAppHelp() {
  const { lang } = useLang();
  const t = TEXT[lang] ?? TEXT.en;
  const href = `https://wa.me/${HOSPITAL.helpWhatsapp}?text=${encodeURIComponent(t.msg)}`;
  return (
    <a className="wa-help" href={href} target="_blank" rel="noopener noreferrer" aria-label={t.label}>
      <span className="wa-help__icon" aria-hidden="true"><HugeiconsIcon icon={WhatsappIcon} size={24} strokeWidth={1.8} /></span>
      <span className="wa-help__text">{t.label}</span>
    </a>
  );
}
