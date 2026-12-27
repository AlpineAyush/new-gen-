// ------------------------------------------------------------------
// Static content for Phase 1. In Phase 2 most of this moves to the API.
// Doctor names / bios below are PLACEHOLDERS — replace with real data.
// ------------------------------------------------------------------

// ---- Demo photography: free-licence images from Unsplash (unsplash.com/license),
// hot-linked from their CDN. Replace with the hospital's own photos before launch.
export const img = (id, w = 1200, h, crop = 'entropy') =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&q=75&w=${w}${h ? `&h=${h}` : ''}&crop=${crop}`;

export const PHOTOS = {
  heroConsult: 'photo-1631217868264-e5b90bb7e133',
  heroTheatre: 'photo-1770836037350-00139eb5df96',
  heroHills: 'photo-1641121289423-116400cebc11',
  lobby: 'photo-1519494026892-80bbd2d6fd0d',
  mountains: 'photo-1689354376922-3977230082da',
  surgeons: 'photo-1504813184591-01572f98c85f',
};

// Home page hero slideshow (changes every 2 s). The first one shows before the page script loads.
export const HERO_SLIDES = [
  { id: PHOTOS.heroConsult, alt: 'Doctor talking with a patient on the ward' },
  { id: 'photo-1584516150909-c43483ee7932', alt: 'Doctor visiting a smiling patient in her hospital bed' },
  { id: 'photo-1758691462863-9e1b8a863140', alt: 'Doctor explaining treatment to a patient across the desk' },
  { id: 'photo-1765896387398-1e1ae8d2eb85', alt: 'Nurse sharing a laugh with an elderly patient' },
  { id: 'photo-1758691463203-cce9d415b2b5', alt: 'Two doctors reviewing a patient file on a tablet' },
];

export const HOSPITAL = {
  name: 'Alpine Hospital',
  city: 'Dehradun',
  address: 'GMS Road, Dehradun, Uttarakhand 248001',
  phone: '0135 000 0000',
  whatsapp: '919767438011',      // emergency desk
  helpWhatsapp: '919762720067',  // help desk: the floating WhatsApp button on every page
  instagram: 'https://www.instagram.com/aure_peak',
  instagramHandle: '@aure_peak',
  email: 'care@alpinehospital.in',
  mapQuery: 'GMS Road, Dehradun, Uttarakhand',
};

export const EMERGENCY = [
  { area: 'GMS Road', phone: '9767438011', note: 'Main campus · Trauma centre' },
  { area: 'Clock Tower', phone: '9100756009', note: 'City centre unit' },
  { area: 'Vasant Vihar', phone: '9857193772', note: 'West Dehradun' },
  { area: 'Prince Chowk', phone: '9378009581', note: 'Near railway station' },
  { area: 'Race Course', phone: '9115728412', note: 'South Dehradun' },
];

export const SERVICES = [
  {
    slug: 'ambulance', no: '01', title: 'Ambulance',
    short: 'ALS & BLS ambulances dispatched across Dehradun, tracked live.',
    body: 'Advanced and Basic Life Support ambulances staffed with paramedics, stationed at five points across the city for an average response under 15 minutes.',
    points: ['Advanced Life Support (ALS) with ventilator', 'Basic Life Support (BLS)', 'Live vehicle tracking by SMS link', 'Inter-hospital transfers'],
    cta: 'Request ambulance',
  },
  {
    slug: 'air-ambulance', no: '02', title: 'Air Ambulance',
    short: 'Fixed-wing and heli evacuation from the hills and across India.',
    body: 'Critical-care air transfers from remote Uttarakhand districts and other cities, coordinated end-to-end by our transfer desk with a doctor on board.',
    points: ['Helicopter evacuation from hill districts', 'Fixed-wing transfers, pan-India', 'ICU-equipped, doctor on board', 'Bed-to-bed coordination'],
    cta: 'Talk to transfer desk',
  },
  {
    slug: 'blood-test-at-home', no: '03', title: 'Blood Test at Home',
    short: 'Sample collected at your door. Report on your phone.',
    body: 'Book a slot, a certified phlebotomist visits with sealed kits, and NABL-accredited reports arrive in your patient account.',
    points: ['Morning slots from 6:30 AM', 'Fasting tests & full-body panels', 'Reports in 12–24 hours', 'Free collection above ₹999'],
    cta: 'Book home collection',
  },
  {
    slug: 'nursing-care', no: '04', title: 'Nursing at Home',
    short: 'Trained nurses for post-operative, elderly and long-term care.',
    body: 'Hospital-trained nurses and attendants for 12- or 24-hour shifts, supervised by our clinical team with daily vitals reporting.',
    points: ['Post-surgery wound care', 'Elderly & palliative care', 'IV, injections, catheter care', '12-hr / 24-hr shifts'],
    cta: 'Request a nurse',
  },
  {
    slug: 'doctor-home-visit', no: '05', title: 'Doctor Home Visit',
    short: 'A personal physician at home, for when travel is not an option.',
    body: 'General physicians and specialists visit at home for consultation, follow-ups and chronic disease management.',
    points: ['General physician & specialists', 'Same-day visits on request', 'Prescriptions synced to your account', 'Follow-up via teleconsult'],
    cta: 'Book a home visit',
  },
  {
    slug: 'blood-bank', no: '06', title: 'Blood Bank',
    short: 'Live availability by blood group and component, 24×7.',
    body: 'A licensed blood bank with component separation. Availability below is updated from the bank inventory system.',
    points: ['Whole blood, PRBC, platelets, plasma', 'Apheresis platelets', 'Open 24×7', 'Replacement donor guidance'],
    cta: 'Request blood',
  },
  {
    slug: 'donate-blood', no: '07', title: 'Donate Blood',
    short: 'One donation can help up to three patients. Register to donate.',
    body: 'Register as a donor, check eligibility in a minute, and pick a slot. We will also notify you when your group is urgently needed.',
    points: ['Eligibility check in 60 seconds', 'Pick a donation slot', 'Urgent-need alerts by SMS', 'Donor card & certificate'],
    cta: 'Register as donor',
  },
];

const SERVICE_PHOTOS = {
  ambulance: 'photo-1579037005241-a79202c7e9fd',
  'air-ambulance': 'photo-1620734631260-5a3915458976',
  'blood-test-at-home': 'photo-1606206591513-adbfbdd7a177',
  'nursing-care': 'photo-1765896387398-1e1ae8d2eb85',
  'doctor-home-visit': 'photo-1584516150909-c43483ee7932',
  'blood-bank': 'photo-1683791895200-201c0c40310f',
  'donate-blood': 'photo-1615461066159-fea0960485d5',
};
SERVICES.forEach((s) => { s.image = SERVICE_PHOTOS[s.slug]; });

export const BLOOD_STOCK = [
  { group: 'A+', units: 42 }, { group: 'A−', units: 6 },
  { group: 'B+', units: 51 }, { group: 'B−', units: 3 },
  { group: 'O+', units: 64 }, { group: 'O−', units: 2 },
  { group: 'AB+', units: 18 }, { group: 'AB−', units: 0 },
];

export const DEPARTMENTS = [
  { slug: 'cancer-care', name: 'Cancer Care', short: 'Medical, surgical and radiation oncology under one tumour board.',
    conditions: ['Breast cancer', 'Head & neck cancers', 'Lung cancer', 'Blood cancers', 'GI cancers'],
    procedures: ['Chemotherapy & immunotherapy', 'Linear accelerator radiotherapy', 'Onco-surgery', 'PET-CT guided planning'] },
  { slug: 'heart-vascular', name: 'Heart & Vascular Sciences', short: 'A 24×7 cath lab, from angioplasty to complex bypass surgery.',
    conditions: ['Coronary artery disease', 'Heart failure', 'Arrhythmia', 'Valve disease', 'Peripheral vascular disease'],
    procedures: ['Angiography & angioplasty', 'CABG', 'Valve replacement', 'Pacemaker & ICD'] },
  { slug: 'bone-joint', name: 'Bone & Joint', short: 'Joint replacement, sports injury and spine care.',
    conditions: ['Arthritis', 'Fractures & trauma', 'Ligament injuries', 'Back & neck pain', 'Osteoporosis'],
    procedures: ['Total knee & hip replacement', 'Arthroscopy', 'Spine surgery', 'Fracture fixation'] },
  { slug: 'urology', name: 'Urology', short: 'Kidney stones, prostate and reconstructive urology.',
    conditions: ['Kidney stones', 'Enlarged prostate', 'Urinary incontinence', 'Urological cancers'],
    procedures: ['RIRS & PCNL', 'Laser prostate surgery (HoLEP)', 'Kidney transplant support', 'Uro-oncology'] },
  { slug: 'robotic-surgery', name: 'Robotic Surgery', short: 'Smaller incisions, less pain, faster recovery.',
    conditions: ['Prostate & kidney tumours', 'Gynaecological conditions', 'Hernia', 'Colorectal disease'],
    procedures: ['Robotic prostatectomy', 'Robotic hysterectomy', 'Robotic hernia repair', 'Robotic colorectal surgery'] },
  { slug: 'neurosciences', name: 'Neurosciences', short: 'Stroke, epilepsy, brain and spine — 24×7 stroke ready.',
    conditions: ['Stroke', 'Epilepsy', 'Brain tumours', "Parkinson's disease", 'Migraine'],
    procedures: ['Thrombolysis & thrombectomy', 'Neuro-navigation surgery', 'EEG & EMG', 'Deep brain stimulation'] },
  { slug: 'mother-child', name: 'Mother & Child', short: 'Obstetrics, gynaecology, NICU and paediatrics.',
    conditions: ['High-risk pregnancy', 'Infertility', 'PCOS', 'Premature birth', 'Childhood illness'],
    procedures: ['Painless delivery', 'Level III NICU', 'Laparoscopic gynae surgery', 'Vaccination'] },
  { slug: 'internal-medicine', name: 'Internal Medicine', short: 'Diabetes, thyroid, fevers and the first stop for everything else.',
    conditions: ['Diabetes', 'Hypertension', 'Thyroid disorders', 'Infections', 'Lifestyle disease'],
    procedures: ['Preventive health checks', 'Chronic disease programmes', 'Vaccination (adult)', 'Second opinions'] },
];

const DEPT_PHOTOS = {
  'cancer-care': 'photo-1758691463203-cce9d415b2b5',
  'heart-vascular': 'photo-1618939304347-e91b1f33d2ab',
  'bone-joint': 'photo-1516069677018-378515003435',
  urology: 'photo-1631217868264-e5b90bb7e133',
  'robotic-surgery': 'photo-1551076805-e1869033e561',
  neurosciences: 'photo-1758691463110-697a814b2033',
  'mother-child': 'photo-1604807787527-e7ad386cca6a',
  'internal-medicine': 'photo-1758691462863-9e1b8a863140',
};
DEPARTMENTS.forEach((d) => { d.image = DEPT_PHOTOS[d.slug]; });

const D = (id, name, dept, title, years, qual, langs, achievements, intro, days, fee) =>
  ({ id, name, dept, title, years, qual, langs, achievements, intro, days, fee });

export const DOCTORS = [
  {
    ...D('ayush-kukreti', 'Dr. Ayush Kukreti', 'internal-medicine', 'Senior Consultant & Head, Internal Medicine and Critical Care', 11,
      ['MBBS', 'MD (Internal Medicine)', 'Fellowship in Critical Care Medicine', 'ACLS & ATLS certified'], ['Hindi', 'Garhwali', 'English'],
      [
        'Leads the 24×7 medical ICU, with a critical-care team of 40 doctors and nurses',
        'Built the hospital\u2019s sepsis protocol, cutting ICU stay by nearly a third',
        'Runs the diabetes and hypertension programme, with 3,500+ patients on long-term follow-up',
        'Faculty for state CME programmes on emergency medicine and early stroke care',
      ],
      'A physician patients trust with the hardest questions. Dr. Kukreti treats complex fevers, diabetes, heart risk and critical illness, and is known for explaining every decision in plain words, and for picking up the phone when a family is worried.',
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 1000),
    photo: '/doctors/ayush-kukreti.webp',
    featured: true,
    // DEMO FIGURES: replace with audited hospital data before launch.
    stats: [
      { value: '11+', label: 'Years of experience' },
      { value: '25,000+', label: 'Patients treated' },
      { value: '98%', label: 'Treatment success rate' },
      { value: '4.9/5', label: 'Patient rating' },
    ],
  },
  D('arun-mehta', 'Dr. Arun Mehta', 'cancer-care', 'Director, Medical Oncology', 22, ['MBBS', 'MD (Medicine)', 'DM (Medical Oncology)'], ['Hindi', 'English'],
    ['Led 40+ clinical trials in targeted therapy', 'Founded the Uttarakhand Tumour Board'], 'Treats solid tumours with a focus on targeted and immunotherapy, and believes a good plan starts with a long first conversation.', ['Mon', 'Tue', 'Thu', 'Fri'], 1200),
  D('kavita-rawat', 'Dr. Kavita Rawat', 'cancer-care', 'Senior Consultant, Surgical Oncology', 15, ['MBBS', 'MS (General Surgery)', 'MCh (Surgical Oncology)'], ['Hindi', 'Garhwali', 'English'],
    ['2,000+ breast-conserving surgeries', 'Fellowship, Tata Memorial Centre'], 'Specialises in breast and head-and-neck cancer surgery, with an emphasis on preserving function and form.', ['Mon', 'Wed', 'Sat'], 1000),
  D('rohit-bansal', 'Dr. Rohit Bansal', 'heart-vascular', 'Chairman, Cardiology', 26, ['MBBS', 'MD', 'DM (Cardiology)', 'FACC'], ['Hindi', 'English', 'Punjabi'],
    ['10,000+ angioplasties', 'Pioneered radial-first angioplasty in the region'], 'Interventional cardiologist who started the hospital\u2019s 24×7 primary angioplasty programme for heart attacks.', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 1500),
  D('neha-joshi', 'Dr. Neha Joshi', 'heart-vascular', 'Consultant, Cardiac Surgery', 12, ['MBBS', 'MS', 'MCh (CTVS)'], ['Hindi', 'English'],
    ['1,500+ beating-heart bypass surgeries', 'Minimally invasive valve surgery'], 'Cardiac surgeon focused on off-pump bypass and minimally invasive valve repair.', ['Tue', 'Thu', 'Sat'], 1200),
  D('vikram-negi', 'Dr. Vikram Negi', 'bone-joint', 'Head, Orthopaedics & Joint Replacement', 20, ['MBBS', 'MS (Ortho)', 'Fellowship Arthroplasty (Germany)'], ['Hindi', 'Garhwali', 'English'],
    ['5,000+ joint replacements', 'Robotic knee replacement lead'], 'Joint replacement surgeon who wants every patient walking on the day of surgery.', ['Mon', 'Wed', 'Fri'], 1000),
  D('sana-qureshi', 'Dr. Sana Qureshi', 'bone-joint', 'Consultant, Sports Medicine & Arthroscopy', 9, ['MBBS', 'DNB (Ortho)', 'Fellowship Sports Medicine'], ['Hindi', 'Urdu', 'English'],
    ['Team doctor, state athletics squad', 'ACL reconstruction specialist'], 'Treats ligament and cartilage injuries in athletes and weekend trekkers alike.', ['Tue', 'Thu', 'Sat'], 900),
  D('anil-thapa', 'Dr. Anil Thapa', 'urology', 'Senior Consultant, Urology', 18, ['MBBS', 'MS', 'MCh (Urology)'], ['Hindi', 'Nepali', 'English'],
    ['3,000+ laser stone procedures', 'HoLEP programme founder'], 'Endourologist focused on scarless stone and prostate treatment.', ['Mon', 'Tue', 'Fri'], 1000),
  D('meera-kapoor', 'Dr. Meera Kapoor', 'urology', 'Consultant, Uro-oncology & Female Urology', 11, ['MBBS', 'MS', 'DNB (Urology)'], ['Hindi', 'English'],
    ['Female pelvic health clinic lead', 'Published 30+ papers'], 'Runs the hospital\u2019s female urology and incontinence clinic.', ['Wed', 'Thu', 'Sat'], 900),
  D('sameer-khanna', 'Dr. Sameer Khanna', 'robotic-surgery', 'Director, Robotic Surgery', 19, ['MBBS', 'MS', 'FRCS (UK)', 'Robotic Fellowship (USA)'], ['Hindi', 'English'],
    ['800+ robotic procedures', 'Proctor for robotic surgical training'], 'Leads the robotic programme across urology, gynaecology and general surgery.', ['Mon', 'Wed', 'Thu'], 1500),
  D('ritu-bisht', 'Dr. Ritu Bisht', 'robotic-surgery', 'Consultant, Robotic Gynae-Oncology', 13, ['MBBS', 'MS (OBG)', 'Fellowship Gynae-Oncology'], ['Hindi', 'Garhwali', 'English'],
    ['First robotic hysterectomy in the state', 'Women\u2019s cancer screening drives'], 'Performs robotic surgery for gynaecological cancers and complex benign conditions.', ['Tue', 'Fri'], 1200),
  D('harish-pant', 'Dr. Harish Pant', 'neurosciences', 'Head, Neurology & Stroke', 21, ['MBBS', 'MD', 'DM (Neurology)'], ['Hindi', 'Kumaoni', 'English'],
    ['Built 24×7 stroke pathway (door-to-needle < 45 min)', 'Epilepsy surgery programme'], 'Neurologist with a special interest in stroke and epilepsy.', ['Mon', 'Tue', 'Thu'], 1200),
  D('aditi-sharma', 'Dr. Aditi Sharma', 'neurosciences', 'Consultant, Neurosurgery', 10, ['MBBS', 'MS', 'MCh (Neurosurgery)'], ['Hindi', 'English'],
    ['Awake brain surgery', 'Minimally invasive spine'], 'Neurosurgeon for brain tumours and minimally invasive spine surgery.', ['Wed', 'Fri', 'Sat'], 1200),
  D('pooja-chauhan', 'Dr. Pooja Chauhan', 'mother-child', 'Director, Obstetrics & Gynaecology', 17, ['MBBS', 'MD (OBG)', 'FICOG'], ['Hindi', 'English'],
    ['8,000+ deliveries', 'High-risk pregnancy unit lead'], 'Obstetrician focused on high-risk pregnancy and respectful birth.', ['Mon', 'Tue', 'Wed', 'Fri'], 900),
  D('rahul-dobhal', 'Dr. Rahul Dobhal', 'mother-child', 'Consultant, Neonatology & Paediatrics', 12, ['MBBS', 'MD (Paeds)', 'DM (Neonatology)'], ['Hindi', 'Garhwali', 'English'],
    ['Level III NICU lead', 'Survival of 26-week preterm babies'], 'Neonatologist who runs the NICU and paediatric emergency.', ['Mon', 'Thu', 'Sat'], 800),
  D('suresh-iyer', 'Dr. Suresh Iyer', 'internal-medicine', 'Senior Consultant, Internal Medicine', 24, ['MBBS', 'MD (Medicine)'], ['Hindi', 'English', 'Tamil'],
    ['Diabetes reversal programme', 'Former medical director, district hospital'], 'Physician for diabetes, hypertension and puzzling fevers.', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 700),
  D('farah-ali', 'Dr. Farah Ali', 'internal-medicine', 'Consultant, Endocrinology', 8, ['MBBS', 'MD', 'DM (Endocrinology)'], ['Hindi', 'Urdu', 'English'],
    ['Thyroid & PCOS clinic', 'Insulin pump programme'], 'Endocrinologist for thyroid, diabetes and hormonal disorders.', ['Tue', 'Thu', 'Sat'], 900),
];

// Stock portraits for the demo only. These are models, not the doctors named above.
const DOCTOR_PHOTOS = {
  'arun-mehta': 'photo-1758691463582-11aea602cd4a',
  'kavita-rawat': 'photo-1623854767648-e7bb8009f0db',
  'rohit-bansal': 'photo-1678940805950-73f2127f9d4e',
  'neha-joshi': 'photo-1659353888906-adb3e0041693',
  'vikram-negi': 'photo-1612349317150-e413f6a5b16d',
  'sana-qureshi': 'photo-1683348758606-860c720fda9a',
  'anil-thapa': 'photo-1622253692010-333f2da6031d',
  'meera-kapoor': 'photo-1706565029539-d09af5896340',
  'sameer-khanna': 'photo-1712215544003-af10130f8eb3',
  'ritu-bisht': 'photo-1758691462651-611d730c5272',
  'harish-pant': 'photo-1637059824899-a441006a6875',
  'aditi-sharma': 'photo-1673865641073-4479f93a7776',
  'pooja-chauhan': 'photo-1757125736482-328a3cdd9743',
  'rahul-dobhal': 'photo-1659353888101-6e53e32515fe',
  'suresh-iyer': 'photo-1645066928295-2506defde470',
  'farah-ali': 'photo-1713865467253-ce0ac8477d34',
};
DOCTORS.forEach((d) => { if (DOCTOR_PHOTOS[d.id]) d.photo = img(DOCTOR_PHOTOS[d.id], 640, 800, 'faces'); });

export const PACKAGES = [
  { name: 'Essential', price: 1499, tests: 42, for: 'Adults under 35', items: ['CBC', 'Blood sugar (F)', 'Lipid profile', 'Liver & kidney function', 'Urine routine', 'Physician consult'] },
  { name: 'Executive', price: 4999, tests: 78, for: 'Adults 35+', items: ['Everything in Essential', 'HbA1c', 'Thyroid profile', 'ECG & 2D Echo', 'Chest X-ray', 'Vitamin D & B12'] },
  { name: 'Heart Check', price: 6999, tests: 64, for: 'Risk factors / family history', items: ['TMT', '2D Echo', 'Lipid advanced', 'hs-CRP', 'Cardiologist consult', 'Diet plan'] },
  { name: 'Women 40+', price: 5499, tests: 70, for: 'Women over 40', items: ['Mammography', 'Pap smear', 'Bone density', 'Thyroid', 'Gynaecologist consult', 'Vitamin panel'] },
];

export const INSURERS = ['Star Health', 'HDFC ERGO', 'ICICI Lombard', 'Niva Bupa', 'Care Health', 'Bajaj Allianz', 'Tata AIG', 'New India Assurance', 'CGHS', 'ECHS', 'Ayushman Bharat (PM-JAY)', 'Medi Assist (TPA)'];

export const STATS = [
  { value: 350, suffix: '', label: 'Beds' },
  { value: 120, suffix: '+', label: 'Specialists' },
  { value: 24, suffix: '×7', label: 'Emergency & trauma' },
  { value: 15, suffix: ' min', label: 'Avg. ambulance response' },
];

// Live numbers: defaults here, edited from the admin panel (stored via lib/store.js).
export const DEFAULT_BEDS = [
  { name: 'General ward', free: 42, total: 180 },
  { name: 'Private rooms', free: 9, total: 60 },
  { name: 'ICU', free: 12, total: 40 },
  { name: 'NICU', free: 3, total: 16 },
  { name: 'HDU', free: 6, total: 20 },
  { name: 'Emergency bays', free: 5, total: 24 },
];
export const DEFAULT_OPS = { opdWait: 18, ambulances: 4 };

// Admin edits to doctors (fee, OPD days, bookings, profile text, photo) are stored in
// localStorage and applied here on load, so every public page sees them.
const OVERRIDES_KEY = 'alpine.doctorOverrides';
const BUILT_IN_PHOTO = Object.fromEntries(DOCTORS.map((d) => [d.id, d.photo])); // before any edits
export function applyDoctorOverrides() {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(OVERRIDES_KEY)) ?? {}; } catch { /* ignore */ }
  DOCTORS.forEach((d) => Object.assign(d, o[d.id] ?? {}));
}
export function saveDoctorOverride(id, patch) {
  if ('photo' in patch && !patch.photo) patch = { ...patch, photo: BUILT_IN_PHOTO[id] }; // no uploaded photo: built-in one
  let o = {};
  try { o = JSON.parse(localStorage.getItem(OVERRIDES_KEY)) ?? {}; } catch { /* ignore */ }
  o[id] = { ...(o[id] ?? {}), ...patch };
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(o));
  const d = DOCTORS.find((x) => x.id === id);
  if (d) Object.assign(d, patch);
}
if (typeof window !== 'undefined') applyDoctorOverrides(); // browser only (the API server imports this file too)

export const deptName = (slug) => DEPARTMENTS.find((d) => d.slug === slug)?.name ?? slug;
