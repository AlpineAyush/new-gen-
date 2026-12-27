// Feedback topics for the floating Feedback button. Shared by the website form,
// the server (server/staff.js checks the key) and the staff panel.
// `serious` = mistreatment, abuse or safety: shown first and in red in the panel.
// `icon` = a @hugeicons/core-free-icons name (the website maps it).
// `person` = asks who it was about (doctor list for doctors, free text for staff).
export const FEEDBACK_TOPICS = [
  { key: 'doctor', label: 'Doctor’s behaviour', hi: 'डॉक्टर का व्यवहार', icon: 'Stethoscope02Icon', person: 'doctor' },
  { key: 'staff', label: 'Nurse or staff behaviour', hi: 'नर्स या स्टाफ़ का व्यवहार', icon: 'UserGroupIcon', person: 'staff' },
  { key: 'mistreatment', label: 'Misbehaviour with a patient', hi: 'मरीज़ से दुर्व्यवहार', icon: 'Alert02Icon', person: 'staff', serious: true },
  { key: 'cleanliness', label: 'Cleanliness & surroundings', hi: 'सफ़ाई और आसपास', icon: 'CleanIcon' },
  { key: 'service', label: 'Service (OPD, lab, pharmacy)', hi: 'सेवा (OPD, लैब, फ़ार्मेसी)', icon: 'Hospital01Icon' },
  { key: 'waiting', label: 'Waiting time & appointments', hi: 'इंतज़ार और अपॉइंटमेंट', icon: 'Clock01Icon' },
  { key: 'billing', label: 'Billing & charges', hi: 'बिल और शुल्क', icon: 'Invoice01Icon' },
  { key: 'emergency', label: 'Emergency & ambulance', hi: 'इमरजेंसी और एम्बुलेंस', icon: 'AmbulanceIcon' },
  { key: 'food', label: 'Food & canteen', hi: 'खाना और कैंटीन', icon: 'Restaurant01Icon' },
  { key: 'safety', label: 'Safety, security & privacy', hi: 'सुरक्षा और गोपनीयता', icon: 'Shield01Icon', serious: true },
  { key: 'facilities', label: 'Parking, lifts & washrooms', hi: 'पार्किंग, लिफ़्ट और शौचालय', icon: 'ParkingAreaCircleIcon' },
  { key: 'website', label: 'Website or online booking', hi: 'वेबसाइट या ऑनलाइन बुकिंग', icon: 'ComputerIcon' },
  { key: 'compliment', label: 'Thank you / compliment', hi: 'धन्यवाद / तारीफ़', icon: 'FavouriteIcon' },
  { key: 'suggestion', label: 'Suggestion or idea', hi: 'सुझाव या विचार', icon: 'Idea01Icon' },
  { key: 'other', label: 'Something else', hi: 'कुछ और', icon: 'Message01Icon' },
];
export const topicOf = (key) => FEEDBACK_TOPICS.find((t) => t.key === key);
