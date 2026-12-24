import { getStore, setStore } from '../lib/store.js';
import { DOCTORS } from '../data/site.js';

// Fills the demo store once, so the admin panel has something to show
// before anyone has used the public forms. Phase 2: real data from the API.
export function seedDemoData() {
  if (getStore('seeded', false)) return;
  const iso = (dayOffset, h = 10, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d; };
  const day = (o) => iso(o).toLocaleDateString('en-CA');
  const pick = (id) => DOCTORS.find((d) => d.id === id) ?? DOCTORS[0];
  const names = ['Priya Rawat', 'Mohan Singh Bisht', 'Kavita Negi', 'Rahul Thapliyal', 'Sunita Joshi', 'Arjun Chauhan', 'Meena Dobhal', 'Vikas Pant', 'Anjali Uniyal', 'Deepak Semwal'];
  const docIds = DOCTORS.map((d) => d.id);
  const slots = ['09:00', '09:20', '10:00', '10:40', '11:20', '12:00', '16:00', '16:40', '17:20'];
  const appts = names.map((n, i) => {
    const doc = pick(docIds[(i * 3) % docIds.length]);
    return {
      id: 'AH' + (482100 + i * 37), doctor: doc.id, doctorName: doc.name, dept: doc.dept,
      patient: { name: n, age: 24 + ((i * 7) % 50), gender: i % 2 ? 'Male' : 'Female' },
      mode: i % 4 === 3 ? 'video' : 'in-person', reason: ['Follow-up', 'Chest discomfort', 'Knee pain', 'Fever', 'Diabetes review', 'Pregnancy check-up'][i % 6],
      date: day(i < 6 ? 0 : 1), slot: slots[i % slots.length], token: 5 + i * 2,
      bookedBy: '98' + String(37000000 + i * 1234567).slice(0, 8),
      status: i < 2 ? 'Arrived' : i === 5 ? 'Cancelled' : 'Booked', at: iso(-1, 18, i).toISOString(), demo: true,
    };
  });
  const req = (type, data, mins, status = 'New') => ({ id: 'RQ' + Math.random().toString(36).slice(2, 8).toUpperCase(), type, data, status, at: new Date(Date.now() - mins * 60000).toISOString(), demo: true });
  const requests = [
    req('Ambulance', { Name: 'Harish Rana', Phone: '9837012345', Type: 'ALS (critical)', Pickup: 'Near ISBT, Clement Town', Condition: 'Chest pain, sweating' }, 4),
    req('Call back', { Name: 'Neha Kothari', Phone: '9412098765', Purpose: 'Treatment cost estimate', 'Preferred time': 'Evening (4–10)' }, 18),
    req('Blood request', { Patient: 'Ramesh Gusain', Group: 'O-', Component: 'PRBC', Units: '2', Hospital: 'Ward 3B', Phone: '9719055501' }, 35, 'In progress'),
    req('Blood Test at Home', { Patient: 'Savitri Devi', Phone: '9897011122', Date: day(1), Slot: '07:30', Address: '14 Rajpur Road, near Clock Tower', Notes: 'HbA1c, lipid profile' }, 52),
    req('Nursing at Home', { Patient: 'K. L. Bahuguna', Phone: '9760344455', Date: day(1), Slot: 'Morning', Address: 'Vasant Vihar Phase 2, H. No. 88', Shift: '12-hour', Notes: 'Post-surgery wound care' }, 95, 'In progress'),
    req('Donor registration', { Name: 'Ankit Panwar', Group: 'B+', Phone: '8126077788', 'Preferred date': day(3), 'SMS alerts': 'Yes' }, 140, 'Done'),
    req('International enquiry', { Name: 'Bishnu Shrestha', Country: 'Nepal', WhatsApp: '+977 9841122334', Need: 'Knee replacement estimate' }, 220),
  ];
  setStore('appointments', [...getStore('appointments', []), ...appts]);
  setStore('requests', [...getStore('requests', []), ...requests]);
  setStore('labReports', [
    { id: 'LR-20931', patient: 'Priya Rawat', phone: '9837000000', test: 'Complete blood count', date: day(-1), status: 'Ready', demo: true },
    { id: 'LR-20932', patient: 'Mohan Singh Bisht', phone: '9837123456', test: 'Lipid profile', date: day(-1), status: 'Ready', demo: true },
    { id: 'LR-20940', patient: 'Kavita Negi', phone: '9837246912', test: 'Thyroid profile (T3, T4, TSH)', date: day(0), status: 'Processing', demo: true },
  ]);
  setStore('seeded', true);
}

export function clearDemoData() {
  ['appointments', 'requests', 'labReports', 'beds', 'ops', 'bloodStock', 'seeded'].forEach((k) => localStorage.removeItem('alpine.' + k));
  localStorage.removeItem('alpine.doctorOverrides');
}
