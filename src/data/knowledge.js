// Hospital knowledge base for the symptom-guide agent's search_knowledge (RAG) tool.
// Each item is one short, self-contained chunk; it is embedded (server/seed-knowledge.js) and
// searched by meaning, so a patient can ask things like "how do I prepare for a blood test?" or
// "what papers do I need for admission?" and the agent answers only from what it retrieves.
//
// DEMO CONTENT: timings, charges and policies below are placeholders and MUST be reviewed and
// corrected by the hospital before launch. Keep each chunk factual, short, and about one topic.

export const KNOWLEDGE = [
  { slug: 'opd-timings', title: 'OPD timings', category: 'visiting',
    content: 'OPD runs Monday to Saturday, in the morning from 9:00 AM to 12:30 PM and in the evening from 4:00 PM to 5:30 PM. It is closed on Sundays except for emergencies. Each doctor sits on fixed days, so check the doctor page or ask the symptom guide who is available.' },
  { slug: 'emergency-24x7', title: 'Emergency and casualty', category: 'emergency',
    content: 'The emergency department is open 24 hours a day, every day. Call 9767438011 or come straight in. For chest pain, stroke signs, trouble breathing, severe injury, poisoning, a seizure or heavy bleeding, do not wait for an appointment — go to emergency now.' },
  { slug: 'book-appointment', title: 'Booking an appointment', category: 'appointments',
    content: 'You can book online up to 14 days ahead. Pick a department, or let the symptom guide suggest one, then choose a doctor and a free time slot. You can book for yourself or for a family member. Walk-in OPD registration is also available during OPD hours.' },
  { slug: 'what-to-bring', title: 'What to bring to your visit', category: 'appointments',
    content: 'Bring a government photo ID, any past prescriptions and reports, a list of the medicines you take, and your insurance or TPA card if you have one. Come about 15 minutes early for registration. For a child, bring their vaccination record.' },
  { slug: 'reschedule-cancel', title: 'Changing or cancelling an appointment', category: 'appointments',
    content: 'You can reschedule or cancel from the booking confirmation on the website, or by calling the hospital. There is no charge to change an OPD appointment. If you miss a slot, just book another one.' },
  { slug: 'fasting-blood-test', title: 'Preparing for a blood test', category: 'tests',
    content: 'For a fasting blood sugar or lipid (cholesterol) test, have nothing to eat or drink except water for 10 to 12 hours before. Take your regular medicines with a sip of water unless your doctor says otherwise. Most other blood tests need no fasting. Home sample collection is available.' },
  { slug: 'ultrasound-prep', title: 'Preparing for an ultrasound', category: 'tests',
    content: 'For a lower-abdomen or pelvic ultrasound, drink 4 to 6 glasses of water about an hour before and keep a full bladder. For an upper-abdomen ultrasound, come fasting for 6 hours. Wear loose, comfortable clothing.' },
  { slug: 'ct-mri-prep', title: 'Preparing for a CT or MRI scan', category: 'tests',
    content: 'For a scan with contrast dye you may be asked to fast for about 4 hours. Tell the staff about any allergy, kidney problem or pregnancy, and about any metal implant or pacemaker before an MRI. Scans are usually by prior appointment.' },
  { slug: 'collect-reports', title: 'Getting your test reports', category: 'tests',
    content: 'Lab reports can be viewed and downloaded from the Reports section of the website using your report code and the one-time check on the page. Paper copies can be collected from the lab counter. For privacy, reports are not read out over the phone.' },
  { slug: 'home-sample', title: 'Blood test at home', category: 'services',
    content: 'Trained staff can collect blood samples at your home. Book it from the services on the website; a small home-visit charge applies on top of the test cost. Your reports reach you the same way as for an in-hospital test.' },
  { slug: 'admission-process', title: 'Getting admitted', category: 'admission',
    content: 'A planned admission is arranged by your treating doctor, who gives you an admission advice note. At admission, bring a photo ID, the advice note, insurance or TPA details and a family attendant. A refundable deposit may be taken for self-paying patients and is adjusted in the final bill.' },
  { slug: 'admission-documents', title: 'Documents needed for admission', category: 'admission',
    content: 'Carry the patient\u2019s government photo ID, past reports related to the illness, the doctor\u2019s admission note, and your insurance policy or TPA card if you want cashless treatment. For a planned surgery, also bring any pre-operative test reports.' },
  { slug: 'discharge-process', title: 'Discharge', category: 'admission',
    content: 'On the day of discharge your doctor signs the discharge summary, the bill is settled or sent for insurance approval, and the pharmacy hands over any take-home medicines. You receive a discharge summary with follow-up instructions — keep it for your next visit.' },
  { slug: 'insurance-cashless', title: 'Insurance and cashless treatment', category: 'billing',
    content: 'The hospital works with major insurers and TPAs for cashless treatment. Show your insurance or TPA card at the insurance desk for pre-authorisation before a planned admission, or within 24 hours for an emergency. Cashless depends on the insurer approving it; anything not covered is paid by the patient.' },
  { slug: 'payment-methods', title: 'Paying your bill', category: 'billing',
    content: 'Bills can be paid by cash, UPI, or debit or credit card at the billing counter, and you get an itemised bill and receipt. For insurance patients, only the part the insurer does not cover is collected at discharge.' },
  { slug: 'ambulance', title: 'Ambulance', category: 'services',
    content: 'A 24x7 ambulance can be sent to you — call 9767438011. Basic and advanced life-support ambulances are available, and an air ambulance for long-distance critical transfers. Give the address, the patient\u2019s main problem and a phone number.' },
  { slug: 'blood-bank', title: 'Blood bank and donation', category: 'services',
    content: 'The blood bank issues blood against a doctor\u2019s requisition and a cross-match, and a family or voluntary donor is usually asked to replace the units used. Live stock by blood group is shown on the website. Healthy adults aged 18 to 65 can donate every three months.' },
  { slug: 'visiting-hours', title: 'Visiting hours for admitted patients', category: 'visiting',
    content: 'General ward visiting is usually 11:00 AM to 12:00 noon and 5:00 PM to 6:00 PM. ICU visiting is short and limited to one attendant at fixed times, on the unit\u2019s advice. One attendant may stay overnight with an admitted patient.' },
  { slug: 'pharmacy', title: 'Pharmacy', category: 'services',
    content: 'The hospital pharmacy is open 24 hours for admitted patients and during OPD hours for others. Bring a valid prescription. Generic options are offered where they are available.' },
  { slug: 'video-consult', title: 'Video consultation', category: 'appointments',
    content: 'Some doctors offer video consultations. Choose the video option when booking and you will get a link to join at your slot time. It suits follow-ups, going over reports and second opinions, but not problems that need a physical examination or an emergency.' },
  { slug: 'international-patients', title: 'International patients', category: 'services',
    content: 'The international patients desk helps with treatment estimates, appointments, visa-letter support, airport pickup, interpreters and accommodation near the hospital. Share your reports in advance for an opinion and an estimate.' },
  { slug: 'second-opinion', title: 'Second opinion', category: 'appointments',
    content: 'You can book a consultation just for a second opinion. Bring or upload your existing reports and scans so the doctor can review them. The symptom guide and the doctors page can help you pick the right specialist.' },
];
