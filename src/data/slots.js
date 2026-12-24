// OPD time slots, shared by the website and the server (server/index.js).
// A slot's token number is its position in this list, so tokens never clash.
export const SLOT_TIMES = ['09:00', '09:20', '09:40', '10:00', '10:20', '10:40', '11:00', '11:20', '12:00', '12:20', '16:00', '16:20', '16:40', '17:00', '17:20'];
export const BOOKING_DAYS = 14; // how far ahead patients can book
export const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
