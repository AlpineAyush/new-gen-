// Symptom → department rules, shared by the "Which doctor?" page and the AI symptom guide (server/guide.js).
// Symptom → department rules. `red: true` marks warning signs that need the
// emergency department, not an OPD booking. Content to be reviewed by the
// hospital's medical director before launch.
export const AREAS = [
  { k: 'head', icon: '🧠', en: 'Head & brain', items: [
    { en: 'Sudden, very severe headache', hi: 'अचानक बहुत तेज़ सिरदर्द', red: true },
    { en: 'Face drooping, weakness on one side or slurred speech', hi: 'चेहरा टेढ़ा होना, एक तरफ़ कमज़ोरी या बोलने में दिक्कत', red: true },
    { en: 'Fit / seizure', hi: 'दौरा पड़ना', red: true },
    { en: 'Headaches that keep coming back', hi: 'बार-बार सिरदर्द', dept: 'neurosciences', why: 'Recurring headaches and migraine are assessed by a neurologist.' },
    { en: 'Dizziness, numbness or tingling', hi: 'चक्कर, सुन्नपन या झनझनाहट', dept: 'neurosciences', why: 'Nerve-related symptoms need a neurological examination.' },
    { en: 'Memory problems', hi: 'याददाश्त की समस्या', dept: 'neurosciences', why: 'Memory changes are evaluated by a neurologist, often with simple tests and a scan.' },
  ] },
  { k: 'chest', icon: '❤️', en: 'Chest & heart', items: [
    { en: 'Chest pain or pressure, may spread to arm or jaw', hi: 'छाती में दर्द या दबाव, जो बांह या जबड़े तक जाए', red: true },
    { en: 'Breathless even at rest', hi: 'आराम करते हुए भी सांस फूलना', red: true },
    { en: 'Racing or uneven heartbeat', hi: 'धड़कन तेज़ या अनियमित', dept: 'heart-vascular', why: 'Palpitations are checked with an ECG and, if needed, a Holter test.' },
    { en: 'Breathless on stairs or walking', hi: 'सीढ़ियां चढ़ने या चलने पर सांस फूलना', dept: 'heart-vascular', why: 'Breathlessness on effort can be an early heart sign. A cardiologist may order an echo or TMT.' },
    { en: 'High blood pressure', hi: 'हाई ब्लड प्रेशर', dept: 'heart-vascular', why: 'Uncontrolled BP needs a heart-risk check and the right medicines.' },
    { en: 'Swelling in feet or legs', hi: 'पैरों में सूजन', dept: 'heart-vascular', why: 'Leg swelling can come from the heart, veins or kidneys. A cardiologist starts the work-up.' },
  ] },
  { k: 'stomach', icon: '🫄', en: 'Stomach & digestion', items: [
    { en: 'Vomiting blood or black stools', hi: 'खून की उल्टी या काला मल', red: true },
    { en: 'Severe stomach pain that won\u2019t settle', hi: 'पेट में तेज़ दर्द जो ठीक न हो', red: true },
    { en: 'Acidity, gas or indigestion', hi: 'एसिडिटी, गैस या अपच', dept: 'internal-medicine', why: 'A physician can treat most digestive problems and refer you if a scope is needed.' },
    { en: 'Loose motions or constipation', hi: 'दस्त या कब्ज़', dept: 'internal-medicine', why: 'Usually managed by a physician, with stool or blood tests if needed.' },
    { en: 'Yellow eyes or skin', hi: 'आंखें या त्वचा पीली होना', dept: 'internal-medicine', why: 'Jaundice needs liver tests. Start with a physician the same week.' },
  ] },
  { k: 'bone', icon: '🦴', en: 'Bones, joints & back', items: [
    { en: 'Possible broken bone after a fall or accident', hi: 'गिरने या दुर्घटना के बाद हड्डी टूटने का शक', red: true },
    { en: 'Knee or hip pain', hi: 'घुटने या कूल्हे में दर्द', dept: 'bone-joint', why: 'An orthopaedic surgeon checks the joint, usually with an X-ray first.' },
    { en: 'Back or neck pain', hi: 'कमर या गर्दन में दर्द', dept: 'bone-joint', why: 'Our spine specialists sit in Bone & Joint.' },
    { en: 'Sports injury or sprain', hi: 'खेल में चोट या मोच', dept: 'bone-joint', why: 'Sports injuries are treated by orthopaedics and physiotherapy together.' },
    { en: 'Joint pain with swelling in many joints', hi: 'कई जोड़ों में दर्द और सूजन', dept: 'internal-medicine', why: 'Pain in many joints may be arthritis of the immune kind. A physician runs the blood tests first.' },
  ] },
  { k: 'urine', icon: '💧', en: 'Urine & kidney', items: [
    { en: 'Unable to pass urine at all', hi: 'पेशाब बिल्कुल न आना', red: true },
    { en: 'Burning while passing urine', hi: 'पेशाब में जलन', dept: 'urology', why: 'Often an infection. A urine test confirms it.' },
    { en: 'Pain in the side or kidney stone', hi: 'बगल में दर्द या पथरी', dept: 'urology', why: 'Stones are treated by urologists, many without open surgery.' },
    { en: 'Waking up at night to pass urine', hi: 'रात में बार-बार पेशाब के लिए उठना', dept: 'urology', why: 'In men over 50 this is often the prostate. A urologist can check it simply.' },
    { en: 'Blood in urine', hi: 'पेशाब में खून', dept: 'urology', why: 'Blood in urine always needs a urologist\u2019s check, even if it stops.' },
  ] },
  { k: 'body', icon: '🌡️', en: 'Whole body / fever', items: [
    { en: 'Fever with rash, bleeding gums or drowsiness', hi: 'बुखार के साथ दाने, मसूड़ों से खून या बेहोशी जैसी हालत', red: true },
    { en: 'Fever for a few days', hi: 'कुछ दिनों से बुखार', dept: 'internal-medicine', why: 'A physician checks for dengue, typhoid and other infections common in the season.' },
    { en: 'Diabetes or thyroid not in control', hi: 'डायबिटीज़ या थायराइड कंट्रोल में नहीं', dept: 'internal-medicine', why: 'Our physicians run the diabetes and thyroid clinics.' },
    { en: 'Always tired, weak or low', hi: 'हमेशा थकान या कमज़ोरी', dept: 'internal-medicine', why: 'Common causes are anaemia, thyroid and vitamin deficiency, which a physician tests for.' },
    { en: 'Cough for more than 3 weeks', hi: '3 हफ़्ते से ज़्यादा खांसी', dept: 'internal-medicine', why: 'A long cough needs a chest X-ray and a TB check.' },
  ] },
  { k: 'women', icon: '🤰', en: 'Women\u2019s health & pregnancy', items: [
    { en: 'Bleeding or severe pain in pregnancy', hi: 'गर्भावस्था में खून आना या तेज़ दर्द', red: true },
    { en: 'Pregnancy check-up', hi: 'गर्भावस्था जांच', dept: 'mother-child', why: 'Our obstetricians follow you from the first scan to delivery.' },
    { en: 'Irregular or painful periods', hi: 'अनियमित या दर्दनाक माहवारी', dept: 'mother-child', why: 'A gynaecologist checks for PCOS, thyroid and other causes.' },
    { en: 'Lump in the breast', hi: 'स्तन में गांठ', dept: 'cancer-care', why: 'Most breast lumps are not cancer, but each one should be checked by a breast specialist.' },
  ] },
  { k: 'lump', icon: '🔍', en: 'Lump, weight loss or long illness', items: [
    { en: 'A lump anywhere that is growing', hi: 'कहीं भी बढ़ती हुई गांठ', dept: 'cancer-care', why: 'A growing lump should be examined, and often biopsied, by a specialist.' },
    { en: 'Losing weight without trying', hi: 'बिना कोशिश के वज़न घटना', dept: 'internal-medicine', why: 'A physician looks for the cause first: thyroid, diabetes, infection or other conditions.' },
    { en: 'A wound or ulcer that won\u2019t heal', hi: 'घाव या छाला जो भरता नहीं', dept: 'cancer-care', why: 'A non-healing ulcer, especially in the mouth, needs a specialist\u2019s look.' },
    { en: 'Second opinion on a cancer diagnosis', hi: 'कैंसर निदान पर दूसरी राय', dept: 'cancer-care', why: 'Our tumour board reviews your reports and gives a written plan.' },
  ] },
];

export const AREA_HI = {
  head: 'सिर और दिमाग', chest: 'छाती और दिल', stomach: 'पेट और पाचन', bone: 'हड्डी, जोड़ और कमर',
  urine: 'पेशाब और किडनी', body: 'पूरा शरीर / बुखार', women: 'महिला स्वास्थ्य और गर्भावस्था', lump: 'गांठ, वज़न घटना या लंबी बीमारी',
};
