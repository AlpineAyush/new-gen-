import { createContext, useContext, useEffect, useState } from 'react';

// ------------------------------------------------------------------
// English / Hindi. Keys are the English text, so untranslated strings
// simply fall back to English. Phase 1 covers the parts every patient
// touches (menus, home, emergency, forms, symptom helper). Phase 2 moves
// page content into the admin CMS with a Hindi field for each item.
// Hindi copy should be checked by a native speaker before launch.
// ------------------------------------------------------------------

const HI = {
  // feedback panel
  'Feedback': 'फ़ीडबैक', 'Close': 'बंद करें', 'How did': 'हमारी सेवा', 'we do?': 'कैसी रही?',
  'Praise, a complaint or an idea: it goes straight to the hospital administration. You can stay anonymous.': 'तारीफ़, शिकायत या सुझाव: यह सीधे अस्पताल प्रशासन तक जाता है। आप अपना नाम छिपा सकते हैं।',
  'Your overall experience': 'आपका कुल अनुभव', 'optional': 'वैकल्पिक', 'Rating': 'रेटिंग',
  'Very poor': 'बहुत खराब', 'Poor': 'खराब', 'Okay': 'ठीक', 'Good': 'अच्छा', 'Excellent': 'बहुत अच्छा',
  'What is it about?': 'यह किस बारे में है?', 'Choose what your feedback is about': 'चुनें कि आपकी राय किस बारे में है',
  'We take this very seriously.': 'हम इसे बहुत गंभीरता से लेते हैं।', 'Only the hospital administrator sees this report.': 'यह रिपोर्ट केवल अस्पताल प्रशासक देखते हैं।',
  'If someone is in danger right now, call': 'अगर किसी को अभी खतरा है, तो कॉल करें', 'or our emergency line': 'या हमारी इमरजेंसी लाइन',
  'Which doctor?': 'कौन से डॉक्टर?', 'I don’t know / prefer not to say': 'पता नहीं / बताना नहीं चाहते',
  'Who was it, or which ward or department?': 'कौन थे, या कौन सा वार्ड या विभाग?', 'e.g. night nurse, Ward 3, billing counter': 'जैसे रात की नर्स, वार्ड 3, बिलिंग काउंटर',
  'Tell us what happened': 'बताइए क्या हुआ', 'Who helped you, and how?': 'किसने आपकी मदद की, और कैसे?', 'What happened, where, and roughly when?': 'क्या हुआ, कहाँ, और लगभग कब?',
  'Please write a little more (at least 10 characters)': 'थोड़ा और लिखें (कम से कम 10 अक्षर)', 'Date of visit': 'विज़िट की तारीख',
  'Send anonymously': 'बिना नाम के भेजें', 'We won’t know who you are, so we can’t reply.': 'हमें पता नहीं चलेगा कि आप कौन हैं, इसलिए हम जवाब नहीं दे पाएंगे।',
  'Your name': 'आपका नाम', 'Please call me about this': 'इस बारे में मुझे कॉल करें', 'Add your mobile number so we can reply': 'जवाब के लिए अपना मोबाइल नंबर जोड़ें',
  'Send feedback': 'फ़ीडबैक भेजें', 'Thank you for telling us.': 'हमें बताने के लिए धन्यवाद।', 'Your reference is': 'आपका रेफ़रेंस नंबर है',
  'Our patient relations team will call you within 2 working days.': 'हमारी टीम 2 कार्य दिवसों में आपको कॉल करेगी।',
  'Every message is read by the hospital administration.': 'हर संदेश अस्पताल प्रशासन पढ़ता है।',
  // home: quick booking card
  'Quick booking': 'जल्दी बुकिंग', 'Next slot': 'अगला स्लॉट', 'Who is the visit for?': 'विज़िट किसके लिए है?', 'Speciality': 'विभाग',
  'Not sure yet': 'अभी पता नहीं', 'Visit type': 'विज़िट का तरीका', 'At hospital': 'अस्पताल में', 'Video call': 'वीडियो कॉल', 'Find slots': 'स्लॉट देखें',
  // header / nav
  'Services': 'सेवाएं', 'Treatments': 'उपचार', 'Doctors': 'डॉक्टर', 'Health checks': 'हेल्थ चेकअप',
  'International': 'अंतरराष्ट्रीय', 'Reports': 'रिपोर्ट', 'Emergency': 'इमरजेंसी', 'Live status': 'लाइव स्थिति',
  'Patients & visitors': 'मरीज़ और आगंतुक', 'Contact & map': 'संपर्क और नक्शा',
  'Book appointment': 'अपॉइंटमेंट बुक करें', 'My account': 'मेरा खाता', 'Log in': 'लॉग इन',
  '24×7 Emergency': '24×7 इमरजेंसी', 'Live OPD queue': 'लाइव OPD कतार', 'Blood availability': 'खून की उपलब्धता',
  'Request a call back': 'कॉल बैक का अनुरोध', 'Call emergency': 'इमरजेंसी कॉल करें',
  'Which doctor?': 'कौन सा डॉक्टर?',

  // home hero
  'Multi-speciality hospital · Dehradun': 'मल्टी-स्पेशियलिटी अस्पताल · देहरादून',
  'Feel better,': 'जल्दी ठीक हों,', 'sooner.': 'बेहतर महसूस करें।',
  'Book a doctor, get tests at home and see your reports on your phone, for yourself or someone you care for.':
    'डॉक्टर से मिलने का समय लें, घर पर जांच करवाएं और अपनी रिपोर्ट फ़ोन पर देखें, अपने लिए या अपने किसी प्रियजन के लिए।',
  'Search knee pain, cardiology, Dr. Negi…': 'घुटने का दर्द, हृदय रोग, डॉ. नेगी… खोजें',
  'Search': 'खोजें', 'Book a visit for': 'किसके लिए बुक करें', 'Myself': 'खुद के लिए', 'Someone else': 'किसी और के लिए',
  'Not sure which doctor you need?': 'समझ नहीं आ रहा कि किस डॉक्टर को दिखाएं?',
  'Ambulance': 'एम्बुलेंस', '15 min average response': 'औसतन 15 मिनट में पहुंच',
  'Tests at home': 'घर पर जांच', 'Sample collected at your door': 'सैंपल आपके घर से लिया जाएगा',
  'Blood bank': 'ब्लड बैंक', 'Live stock by blood group': 'ब्लड ग्रुप के अनुसार लाइव स्टॉक',
  '5 lines across the city': 'शहर भर में 5 लाइनें',
  'avg OPD wait': 'औसत OPD प्रतीक्षा', 'ICU beds free': 'ICU बेड खाली', 'ambulances on standby': 'एम्बुलेंस तैयार',

  // call back form
  'Full name': 'पूरा नाम', 'Mobile number': 'मोबाइल नंबर', 'Purpose of call': 'कॉल का कारण', 'Preferred time': 'सुविधाजनक समय',
  'Book an appointment': 'अपॉइंटमेंट बुक करना', 'Health checkup package': 'हेल्थ चेकअप पैकेज',
  'Treatment cost estimate': 'इलाज का खर्च जानना', 'Insurance / billing': 'बीमा / बिल', 'Home care services': 'घर पर देखभाल सेवाएं',
  'Something else': 'कुछ और', 'As soon as possible': 'जितना जल्दी हो सके', 'Morning (8–12)': 'सुबह (8–12)',
  'Afternoon (12–4)': 'दोपहर (12–4)', 'Evening (4–10)': 'शाम (4–10)', 'Request call back': 'कॉल बैक मंगवाएं',
  'Please enter your name': 'कृपया अपना नाम लिखें', 'Enter a valid 10-digit mobile number': 'सही 10 अंकों का मोबाइल नंबर लिखें',
  'Thanks': 'धन्यवाद', "We'll call you shortly on": 'हम जल्द ही आपको कॉल करेंगे', 
  'Please tick the box to agree before continuing': 'आगे बढ़ने के लिए कृपया सहमति वाले बॉक्स पर टिक करें',
  'We call you back': 'हम आपको कॉल करेंगे',

  // consent
  'I agree to the': 'मैं', 'privacy policy': 'गोपनीयता नीति',
  'and allow Alpine Hospital to use these details to contact me about this request.':
    'से सहमत हूं और अल्पाइन हॉस्पिटल को इस अनुरोध के लिए इन जानकारियों से मुझसे संपर्क करने की अनुमति देता/देती हूं।',
  'If I am sharing someone else\u2019s details, I have their permission.': 'यदि मैं किसी और की जानकारी दे रहा/रही हूं, तो मेरे पास उनकी अनुमति है।',

  // symptom helper
  'Symptom guide': 'लक्षण गाइड', 'Which doctor': 'कौन से डॉक्टर', 'should I see?': 'को दिखाऊं?',
  'Pick what\u2019s bothering you. We\u2019ll suggest the right department and the doctors available. This is guidance, not a diagnosis.':
    'जो परेशानी है उसे चुनें। हम सही विभाग और उपलब्ध डॉक्टर बताएंगे। यह केवल मार्गदर्शन है, जांच या निदान नहीं।',
  'Who is it for?': 'किसके लिए?', 'Adult': 'वयस्क', 'Child (under 14)': 'बच्चा (14 साल से कम)', 'Pregnant': 'गर्भवती',
  'Where is the problem?': 'परेशानी कहां है?', 'What are you feeling?': 'आप क्या महसूस कर रहे हैं?',
  'How long has it been?': 'कितने समय से है?', 'Today': 'आज से', 'A few days': 'कुछ दिनों से', 'Weeks or longer': 'हफ़्तों या ज़्यादा से',
  'Start over': 'फिर से शुरू करें', 'We suggest': 'हमारा सुझाव', 'Doctors available': 'उपलब्ध डॉक्टर',
  'Book with': 'बुक करें', 'This could be an emergency.': 'यह इमरजेंसी हो सकती है।',
  'Don\u2019t wait for an appointment. Call now or go to the nearest emergency department.':
    'अपॉइंटमेंट का इंतज़ार न करें। अभी कॉल करें या नज़दीकी इमरजेंसी विभाग जाएं।',
  'Call': 'कॉल करें', 'Book appointment instead': 'फिर भी अपॉइंटमेंट बुक करें',
  'Head & brain': 'सिर और दिमाग', 'Chest & heart': 'छाती और दिल', 'Stomach & digestion': 'पेट और पाचन',
  'Bones, joints & back': 'हड्डी, जोड़ और कमर', 'Urine & kidney': 'पेशाब और किडनी', 'Whole body / fever': 'पूरा शरीर / बुखार',
  'Women\u2019s health & pregnancy': 'महिला स्वास्थ्य और गर्भावस्था', 'Lump, weight loss or long illness': 'गांठ, वज़न घटना या लंबी बीमारी',
  'Why': 'क्यों', 'Usual first step': 'आम तौर पर पहला कदम',

  // footer / misc
  'Privacy': 'गोपनीयता', 'Terms': 'नियम', 'Patient rights': 'मरीज़ के अधिकार',
  'Call back': 'कॉल बैक', 'Language': 'भाषा',
};

// Services and departments are data, translated by their English name.
Object.assign(HI, {
  'Air Ambulance': 'एयर एम्बुलेंस', 'Blood Test at Home': 'घर पर ब्लड टेस्ट', 'Nursing at Home': 'घर पर नर्सिंग देखभाल',
  'Doctor Home Visit': 'डॉक्टर का घर पर आना', 'Blood Bank': 'ब्लड बैंक', 'Donate Blood': 'रक्तदान करें',
  'Cancer Care': 'कैंसर उपचार', 'Heart & Vascular Sciences': 'हृदय और रक्त वाहिका विज्ञान', 'Bone & Joint': 'हड्डी और जोड़',
  'Urology': 'मूत्र रोग (यूरोलॉजी)', 'Robotic Surgery': 'रोबोटिक सर्जरी', 'Neurosciences': 'न्यूरोसाइंस (मस्तिष्क व नस)',
  'Mother & Child': 'मां और शिशु', 'Internal Medicine': 'जनरल मेडिसिन',
});

const LangCtx = createContext({ lang: 'en', setLang: () => {}, t: (s) => s });

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('alpine.lang') || 'en');
  useEffect(() => {
    localStorage.setItem('alpine.lang', lang);
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
  }, [lang]);
  const t = (s) => (lang === 'hi' && typeof s === 'string' && HI[s]) || s;
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
export const useT = () => useContext(LangCtx).t;

/** EN / हिं switch for the header. */
export function LangToggle({ className = '' }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`lang ${className}`} role="group" aria-label="Language / भाषा">
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en">EN</button>
      <button type="button" aria-pressed={lang === 'hi'} onClick={() => setLang('hi')} lang="hi">हिं</button>
    </div>
  );
}
