# Alpine Hospital, Dehradun: website (Phase 1, frontend)

React 19 + Vite + React Router. No UI kit and no CSS framework: the design system is hand-written in `src/styles/`.

```
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Design direction
Editorial / Swiss-grid, in the style of Awwwards site-of-the-day hospitality and health sites. Warm paper background, pine-ink text, one signal red used only for emergency and focus states.
Type: **Fraunces** (display serif, italics for emphasis), **Geist** (body), **Geist Mono** (labels and numbers).
Motion: masked line reveals, scroll reveals, count-ups, and a hover-driven service card. `prefers-reduced-motion` turns all of it off.
Motif: a Himalayan ridge line ("Alpine").

## Features (your notes → routes)
| # | Feature | Route |
|---|---------|-------|
| 1 | Services: ambulance (with GPS location), air ambulance, home blood test, nursing, doctor home visit, blood bank (live stock by group), blood donation (eligibility check + form) | `/services`, `/services/:slug` |
| 2 | Book appointment: login first (OTP), then **for yourself or someone else** (family saved), doctor, date, slot, confirm with token | `/appointment` |
| 3 | Patient reports: name + mobile (required), report no. (optional), captcha, OTP to the registered number, then the report list | `/reports` |
| 4 | Call back: name, phone, purpose, time. Slide-in drawer from anywhere, plus the contact page | topbar → drawer, `/contact` |
| 5 | Emergency: all 5 numbers, floating SOS button on every page, first-aid guide | `/emergency` |
| 6 | Treatments: Cancer, Heart & Vascular, Bone, Urology, Robotic Surgery, Neuro (+ Mother & Child, Internal Medicine) | `/treatments`, `/treatments/:slug` |
| 7 | Doctors: 2 per department, with achievements, qualifications, experience and intro. Search and filters | `/doctors`, `/doctors/:id` |
| 8 | International: passport login, OTP on WhatsApp, patient journey | `/international` |
| 9 | Google Map + directions | home, `/contact` |

### Extra features added
- **Live status**: OPD queue (track your token), bed availability (`/live`)
- **Health checkup packages** with home-collection toggle (`/health-checkups`)
- **Cost estimator**, insurance/TPA list (CGHS, ECHS, Ayushman Bharat), online bill payment, visiting info (`/patients-visitors`)
- **Patient portal**: appointments (cancel / join video), family members, records, ABHA ID (`/portal`)
- Video consultation option, second-opinion request, live-wait strip on the home page, WhatsApp emergency desk

## Staff admin panel (`/admin`)

Open http://localhost:5173/admin (or "Staff login" in the footer).

**With the API server running (live):** staff sign in with a staff ID and password. Roles are checked on the server, data comes from Supabase, and every change goes into `audit_log`.

1. `npm run create-admin` creates `ADM001` and writes its temporary password to `staff-login.local.txt` (git-ignored). Use `npm run create-admin -- --reset` if it is ever lost.
2. Sign in, then **Settings → Choose your own password**. Delete `staff-login.local.txt`.
3. **Settings → Staff accounts:** add front desk, doctor and lab accounts. Each gets a temporary password, shown once, and is asked to change it.

Five wrong passwords lock an account for 15 minutes; an admin's "Reset" unlocks it. Staff sessions last 12 hours.

**Without the server (demo):** any staff ID like `ADM001`, pick a role, then any 6-digit code.

| Role | Sees |
|---|---|
| Administrator | Everything |
| Front desk | Dashboard, appointments, requests inbox, live status |
| Doctor | Dashboard and their own appointments |
| Lab & blood bank | Dashboard, lab reports, blood stock |

Live: appointments, the requests inbox (every website form), doctor fee / OPD days / online booking, beds, OPD wait, ambulances and blood stock are in the database. The public pages read the live numbers every minute.

**Lab reports (live):** lab or admin staff add a report (patient name, mobile, test) and attach the PDF (max 10 MB; the server checks it really is a PDF). Files sit in the private `lab-reports` bucket and are never given out as storage links: the server sends each PDF itself, after checking that the report still exists and belongs to the person asking. Patients get them in two ways:
- in their dashboard (signed in), or
- on `/reports` with an OTP to the registered mobile, which gives a 10-minute viewing pass.

"Withdraw" deletes the report and its PDF at once. Report codes and sign-in codes are separate, so one can't be used as the other. No SMS is sent when a report is ready yet; that comes with notifications.

Demo: data lives in the browser (`localStorage`, see `src/lib/store.js`); Settings → "Reset demo data" restores the samples.

## Patient sign-in: Google + OTP (`/login`)

All sign-in calls go through `src/lib/authApi.js`. To connect the real services:

1. Copy `.env.example` to `.env`.
2. Set `VITE_GOOGLE_CLIENT_ID`: Google Cloud Console → Credentials → OAuth client ID (Web application). Add `http://localhost:5173` and the live domain as *Authorised JavaScript origins*. The page then shows Google's official button automatically.
3. Set `VITE_API_URL` to the backend. It must provide `POST /auth/otp/send`, `/auth/otp/verify`, `/auth/google` and `/auth/phone/link` (the request and response shapes are at the top of `authApi.js`).
4. Restart `npm run dev`.

With both empty the site stays in demo mode: any 6-digit code works and the Google button signs in a sample user. After Google sign-in, patients must still verify a mobile number, because reports and alerts go to the phone.

**Security:** codes are created, sent, rate-limited and checked only on the server. Never put an SMS/WhatsApp API key in a `VITE_` variable, because everything with that prefix is shipped to the browser.

## Local auth server (`server/index.js`)

It sends and checks OTPs through [DiOTP](https://diotp.diorbit.com/docs) and verifies Google sign-ins.

```
npm run server     # terminal 1 → http://localhost:8787
npm run dev        # terminal 2 → http://localhost:5173
```

`.env` needs `OTP_API_KEY` (DiOTP key, server-only), `VITE_API_URL=/api` and `VITE_GOOGLE_CLIENT_ID`. Vite forwards `/api/*` to the server.

- **DiOTP test mode:** codes only go to the mobile number verified on your DiOTP account, and the free messages are limited. Request "go live" in the DiOTP dashboard before launch.
- **Limits:** the server adds a 30-second resend wait per number. DiOTP also limits each number to 10 codes per hour, and each code to 5 wrong tries and 5 minutes.
- **Database:** `.env` also needs `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (server-only). Schema in `supabase/migrations/`, catalogue in `supabase/seed.sql` (regenerate with `node scripts/seed-sql.mjs`). Patient and staff sessions are stored in the database as hashes, so they survive restarts.

## Other additions

- `/privacy`, `/terms`, `/patient-rights`: draft text, **to be reviewed by the hospital's lawyer** (DPDP Act 2023, NABH).
- Consent checkbox on every form.
- EN / हिंदी toggle (`src/lib/i18n.jsx`). It covers menus, the home hero, forms and the symptom helper. Other page content is translated in Phase 2 via the CMS. **Have a native speaker check the Hindi.**
- `/which-doctor` symptom helper. Its symptom-to-department rules must be **approved by the medical director**.

## Demo photography
All photos are free-licence stock from [Unsplash](https://unsplash.com/license), loaded straight from Unsplash's image CDN. The IDs are in `src/data/site.js` (`PHOTOS`, `SERVICE_PHOTOS`, `DEPT_PHOTOS`, `DOCTOR_PHOTOS`).
The doctor portraits are **models, not the doctors named**. Never publish them next to real doctor names.
If a photo fails to load, the portrait falls back to the initials placeholder.

## Patient messages (`server/notify.js`)

The site creates a message for: booking confirmed, reminder (6 PM the evening before, or 3 hours before if booked late), booking cancelled (by the patient or the front desk), report ready (first upload only), and "we got your request" for website forms (at most one per number per hour). Every message is saved in the `notifications` table first, and a sender inside the API server delivers what is due every 30 seconds and retries failures (4 tries). Staff see all of it under **Messages** (admin and front desk), with "Send again" for failed ones. Patients can turn reminders off in their profile; confirmations, cancellations and reports always go.

**Until a provider is connected, messages are recorded as "Not sent" and nothing reaches patients.** DiOTP only sends login codes, so it can't be used here. Choose one (settings in `.env.example`):

| Provider | What the hospital needs | Notes |
|---|---|---|
| WhatsApp Cloud API (Meta) | Meta Business account (verified), a WhatsApp number, the 5 message templates approved | Best fit: works for international patients too |
| MSG91 SMS | DLT registration (entity, sender ID, templates), usually a few days with company documents | Indian numbers only |
| Resend email (optional, extra) | A domain you can add DNS records to | Only reaches patients who saved an email |

Register the templates with the exact wording in `notify.js` (`T`), variables in the order listed there. The provider code is written to each provider's published API but has not been tried against a live account yet: send yourself a test booking first.

## Other phase 2 features

- **Captcha (Reports page):** the server draws a small sum as strokes and checks the answer; each captcha works once, for 10 minutes. Set `CAPTCHA_SECRET` when running more than one server. For heavier abuse, add Cloudflare Turnstile later.
- **Code-request limit:** at most 6 login or report codes per device every 15 minutes (codes cost money). Behind a proxy set `TRUST_PROXY=1` so the real visitor IP is used.
- **Video consultations:** each video booking gets a private Jitsi Meet room (`VIDEO_BASE_URL`, default `https://meet.jit.si`). The patient's "Join video call" button opens 15 minutes before the slot; doctors use "Start video" in the staff panel. On the free meet.jit.si service the first person to join (the doctor) is asked to sign in with Google or GitHub once; a self-hosted Jitsi or a paid service removes that.
- **Doctor profiles:** admins edit the title, years, qualifications, languages, achievements, the about text and the photo under Doctors → Edit profile. Photos (JPG/PNG/WebP, 3 MB) go to the public `doctor-photos` bucket. Adding brand-new doctors is still done in `src/data/site.js` + the database.
- **Housekeeping:** every hour the server deletes expired sign-ins and code requests older than 2 days.

## AI symptom guide (beta)

On the "Which doctor?" page, patients describe their problem by voice or text (English or Hindi) and get a suggested department, urgency, possible reasons and doctors to book.

- **Voice** uses the browser's own speech recognition and voice (free; best in Chrome and Edge).
- **Answers** come from `server/guide.js` using Google Gemini (a short list of fast flash models, tried in order; `GEMINI_MODEL` to change). The symptom rules in `src/data/symptoms.js` are its knowledge, shared with the list-based guide.
- **Safety:** emergency words (English, Hindi, Hinglish) are caught in code before the AI is called, and show the emergency number (Tele-MANAS 14416 for self-harm). The AI can only pick this hospital's departments, never names medicines, doses or doctors, and every answer is shown with the "not a diagnosis" notice.
- **Privacy:** patients must agree first; nothing is saved by the hospital. Limits: 12 messages per chat, 40 per device per hour, `GUIDE_DAILY_LIMIT` AI calls per day.
- **Switch on:** put `GEMINI_API_KEY` in `.env` (server only) and restart the server. On Gemini's free tier Google may use prompts to improve its products, so use a paid key before real patients use it. Without it the page shows only the list-based guide.
- **Before launch:** the medical director must review `src/data/symptoms.js` and the rules in `server/guide.js`, and test it on real-style cases.

## Replace before launch
- Doctor names and bios in `src/data/site.js` are **placeholders**. Put real photos in `public/doctors/<id>.jpg`, then change `DOCTOR_PHOTOS` so each doctor's `photo` is `'/doctors/<id>.jpg'`.
- Replace the stock photos with the hospital's own photography (building, wards, theatres, ambulances).
- Address, front-desk phone, email and map query are in `HOSPITAL` in `src/data/site.js`.
- Accreditation line in the footer (NABH/NABL): keep it only if it is true.

## Going live

Vercel (pages) + Render (API server), both free. Step-by-step: [DEPLOY.md](DEPLOY.md). Setup files: `vercel.json`, `render.yaml`.

## Project status

- **Phase 1 (frontend):** done.
- **Phase 2 (backend):** done, except parts that wait on outside accounts:
  - WhatsApp/SMS sending: code ready in `server/notify.js`; needs the provider's API keys.
  - Online bill payment (Razorpay/PayU): not built yet.
  - Live OPD queue numbers: simulated until the hospital's queue system can send data. Bed numbers are entered by staff.
  - MIS report exports for staff: not built yet.
  - The symptom guide needs a paid Gemini key before real patients use it.
- **Phase 3 (testing):** in progress. Run `npm test` with the API server running (see `tests/`).
- **Phase 4 (deploy):** not started.
