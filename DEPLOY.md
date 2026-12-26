# Going live (phase 4)

The site has two parts:

| Part | Where | What it costs |
|---|---|---|
| Website pages (`dist/`) | **Vercel** | Free. Never sleeps. |
| API server (`server/`) | **Render**, Singapore region | Free. Sleeps after 15 minutes with no visitors; the first request after that takes about 30–50 seconds. Step 4 keeps it awake. |
| Database and files | Supabase (already set up, Mumbai) | Free plan |

Both Vercel and Render deploy straight from the GitHub repository, and redeploy by themselves every time `main` is pushed.

**Keys never go into GitHub.** You paste them into the Render and Vercel dashboards yourself, copying them from your `.env`.

---

## 1. Render: the API server

1. Go to **render.com** → *Get started* → sign up with **GitHub**.
2. *New* → **Blueprint** → allow access to the `new-gen-` repository → pick it.
   Render reads `render.yaml` and shows a service called **alpine-hospital-api**.
3. Render asks for these values. Copy each one from your `.env`:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `OTP_API_KEY`
   - `VITE_GOOGLE_CLIENT_ID`
   - `GEMINI_API_KEY`
   - `ALLOWED_ORIGINS`: leave it empty for now (filled in after step 2).
4. Click **Apply**. Wait for the deploy to finish (2–4 minutes).
5. Copy the service address shown at the top, like `https://alpine-hospital-api.onrender.com`.
   Check it: open `https://<that address>/api/health`. It should show `"ok":true`.

## 2. Vercel: the website

1. Go to **vercel.com** → sign up with **GitHub**.
2. *Add New* → **Project** → import the `new-gen-` repository.
   Vercel sees it is a Vite site; leave the build settings as they are (`vercel.json` sets them).
3. Open *Environment Variables* and add:
   - `VITE_API_URL` = `https://<your Render address>/api`
   - `VITE_GOOGLE_CLIENT_ID` = the same value as in your `.env`
4. Click **Deploy**. Copy the site address, like `https://new-gen.vercel.app`.

## 3. Connect the two

1. **Render** → alpine-hospital-api → *Environment* → set `ALLOWED_ORIGINS` to the Vercel address
   (no slash at the end, e.g. `https://new-gen.vercel.app`) → *Save* (Render restarts the server).
2. **Google sign-in**: Google Cloud Console → *APIs & Services* → *Credentials* → your OAuth client →
   add the Vercel address under **Authorized JavaScript origins** → *Save*. Takes a few minutes to start working.

## 4. Keep the server awake (optional, recommended)

Render's free plan includes enough hours for one service to run all month. To stop it sleeping:

1. Sign up at **uptimerobot.com** (free).
2. *Add monitor* → type **HTTP(s)** → URL `https://<your Render address>/api/health` → every **5 minutes**.

This also emails you if the server goes down.

## 5. After it is live

Tell Claude the two addresses. It will then:
- check every page and the API on the live site,
- check that visitors can't fake their address to get past the spam limits,
- run a speed check from the live site.

Things to do by hand on the live site:
- Log in with your own phone number (real SMS code), and with Google.
- Open the site on your phone, try the microphone in the symptom guide.
- Staff panel: `https://<vercel address>/admin`, sign in as ADM001.

## Later

- **Own domain** (e.g. alpinehospital.in): add it in Vercel → *Domains*, then add it to `ALLOWED_ORIGINS` on Render and to Google's authorized origins.
- **Before real patients**: paid Gemini key, WhatsApp/SMS keys (`NOTIFY_CHANNEL`), real privacy and terms text, own photos instead of Unsplash.
- **Rate limits and captcha** are kept in the server's memory, so they reset when Render restarts or redeploys. That's fine for one server.
