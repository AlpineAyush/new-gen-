# Phase 3 test report (2026-12-26)

Two passes so far. The second pass added upload tests, speed checks and a load test.

## How to run

1. Start the API server: `npm run server`
2. In another terminal: `npm test`
   - `TEST_AI=1 npm test` also asks the AI one real question (uses Gemini quota).
3. Load test (optional): `npm run test:load`. Only reads public data; nothing is written and no AI is used.
   - More visitors: `LOAD_USERS=100 LOAD_REQUESTS=500 npm run test:load` (in PowerShell: `$env:LOAD_USERS=100; npm run test:load`).

If you run it several times within 15 minutes, the form and lab-report tests show as *skipped*: the server's own limits (8 forms / 10 min, 6 code requests / 15 min per device) are working. Wait, or restart the API server.

The suite makes its own temporary staff and patients in the database and deletes everything it made when it finishes. It never sends a real login code.

## Results

**API suite (`tests/api.test.mjs`): 13 of 13 pass, plus the AI test with `TEST_AI=1`.** Afterwards the database and file storage held no test data, and the doctor photo and live numbers the tests touched were put back.

| Area | What is checked |
|---|---|
| Public data | Health, live status, slots, captcha; the public status has no private fields or email addresses |
| Server basics | Unknown route 404, broken JSON 400, oversized body 413 (and the next request still works), security headers |
| Sign-in required | 15 private routes refuse no token and made-up tokens; patient and staff tokens can't be swapped |
| Staff login | Wrong password refused, injection-style ID refused, lock after repeated wrong passwords, logout ends the session |
| Patients | Profile validation, booking rules (past date, made-up slot, unknown doctor), no double booking, patients can't see or cancel each other's bookings |
| Staff roles | Front desk / doctor / admin permissions; a doctor sees only their own patients |
| Bookings | Status validation, cancellation frees the slot, confirmation and cancellation messages are queued |
| Website forms | Phone required, odd request types refused, very long text cut short |
| Lab reports | No code without a correct captcha, a captcha works once, no PDF without access |
| Symptom guide | Consent required, emergency rules in English, Hinglish and Hindi, Tele-MANAS for self-harm, message limit |
| Lab report upload *(pass 2)* | Only lab/admin can add or upload; non-PDF, empty and over-10 MB files refused; patient downloads exactly the uploaded file (as an attachment, not cached); another patient can't see or download it; a "report ready" message is queued once; withdrawing deletes the report and the stored file |
| Doctor photo *(pass 2)* | Only admin can upload; SVG/script, PDF and over-3 MB files refused even when labelled as images; photo is publicly viewable and shows on the site at once; replacing it deletes the old file |
| Live numbers *(pass 2)* | Front desk can change beds and blood stock, doctors can't; impossible numbers refused; changes show on the public site immediately |

**Browser check: all 23 pages,** at desktop width (1280 px) and phone width (375 px).
- No console errors, no broken images, exactly one main heading per page.
- No sideways scrolling at either width.

## Speed (pass 2)

Measured on the production build (`vite build` + `vite preview`) in the in-app browser.

| | Before | After |
|---|---|---|
| Main JavaScript file | 615 kB (196 kB compressed) | 487 kB (158 kB compressed) |
| Home page first paint / largest paint (this computer) | 0.15 s / 0.15 s | about the same |
| Layout shift (CLS) | 0.000 | 0.000 |
| Long main-thread freezes | none | none |

- Every page except Home, Emergency and the 404 page now loads its own small file when first opened. The five most-used pages are fetched quietly in the background once the home page is idle, so moving around still feels instant.
- Checked after the change: all pages open with one heading and their own tab title; no console errors.
- Home page total download is about 600 kB, mostly photos from Unsplash (largest 142 kB) and the main file.

## Load (pass 2)

`npm run test:load` against the local API server (database in Supabase):

| Route | 20 visitors at once | 100 visitors at once |
|---|---|---|
| Home page live data (`/public/status`) | 3,472/s, median 5 ms (was 114/s, median 130 ms) | 1,287/s, median 25 ms, slowest 0.3 s |
| Free slots | 195/s, median 85 ms | 395/s, median 182 ms, slowest 0.5 s |
| Captcha / health | 9,000+/s, 2 ms | 10,000+/s, under 15 ms |

Every request succeeded; the server answered normally straight afterwards.

## Problems found and fixed

1. **Oversized requests broke the connection.** After a "too large" reply, the visitor's next request failed. Fixed: the server now closes that connection cleanly.
2. **API replies had no browser security headers.** Added `nosniff`, no framing and no referrer.
3. **Headings ran their lines together for screen readers** ("Find yourdoctor."). Fixed in `SplitHeading`; the look is unchanged.
4. **Almost every page had the same browser-tab title.** Each page now takes its title from its main heading.
5. **The WhatsApp number box (International login) had no label.** Fixed.
6. *(pass 2)* **Every visitor downloaded every page's code up front.** Pages now load when opened (main file 615 kB → 487 kB).
7. *(pass 2)* **Each home page visit read the database four times, and every open tab repeated it once a minute.** With many visitors that would overload the free database. The server now shares one reading for 5 seconds and drops it the moment staff change beds, wait times, blood stock or a doctor's details, so the site never shows old numbers after a change.

## Not covered yet (next passes)

- Real login codes and Google sign-in. They need a real phone or Google account, so check them by hand.
- Other browsers (Firefox, Safari) and real phones, including the microphone.
- Speed on a real slow phone network (the numbers above are from a fast computer). Run Lighthouse on the deployed site in phase 4.
- Before launch: host the photos ourselves instead of loading them from Unsplash, and consider fewer web fonts (four families load today).
- WhatsApp/SMS and payments, once those accounts exist.
