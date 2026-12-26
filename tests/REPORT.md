# Phase 3 test report — first pass (2026-12-26)

## How to run

1. Start the API server: `npm run server`
2. In another terminal: `npm test`
   - `TEST_AI=1 npm test` also asks the AI one real question (uses Gemini quota).

If you run it several times within 15 minutes, the form and lab-report tests show as *skipped*: the server's own limits (8 forms / 10 min, 6 code requests / 15 min per device) are working. Wait, or restart the API server.

The suite makes its own temporary staff and patients in the database and deletes everything it made when it finishes. It never sends a real login code.

## Results

**API suite (`tests/api.test.mjs`): 10 of 10 pass, plus the AI test with `TEST_AI=1`.** Afterwards the database held no test data.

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

**Browser check: all 23 pages,** at desktop width (1280 px) and phone width (375 px).
- No console errors, no broken images, exactly one main heading per page.
- No sideways scrolling at either width.

## Problems found and fixed

1. **Oversized requests broke the connection.** After a "too large" reply, the visitor's next request failed. Fixed: the server now closes that connection cleanly.
2. **API replies had no browser security headers.** Added `nosniff`, no framing and no referrer.
3. **Headings ran their lines together for screen readers** ("Find yourdoctor."). Fixed in `SplitHeading`; the look is unchanged.
4. **Almost every page had the same browser-tab title.** Each page now takes its title from its main heading.
5. **The WhatsApp number box (International login) had no label.** Fixed.

## Not covered yet (next passes)

- Real login codes and Google sign-in. They need a real phone or Google account, so check them by hand.
- Report upload and download, and the doctor photo upload. These were tested in phase 2 with one-off scripts; move them into the suite.
- Other browsers (Firefox, Safari) and real phones, including the microphone.
- Speed and load: Lighthouse scores, and many visitors at once.
- WhatsApp/SMS and payments, once those accounts exist.
