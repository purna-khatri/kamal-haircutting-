# Kamal Hair Cutting

A full-stack barbershop website and operations dashboard for **Kamal Hair Cutting** (Sanibheri–Simli, Rukum West, Nepal). It combines a public booking experience with a real-time admin workspace for appointments, queue, payments, and catalog management.

---

## Features

### Customer-facing
- Responsive home, about, services, hairstyles, team, gallery, offers, and contact pages.
- Bilingual interface: **English / नेपाली** (switch saved in `localStorage`).
- Light / dark theme, WhatsApp button, and shop status in Nepal time.
- Online booking with barber selection, live availability, rescheduling, and cancellation.
- Live queue updates via **Server-Sent Events (SSE)** — no polling.
- Coupon validation, customer reviews, contact messages, and password reset.
- Email/password sign-in plus optional **Google OAuth 2.0**.
- Customer dashboard with appointment history, payments, notifications, and profile settings.

### Admin
- Dedicated, full-screen admin portal at `/admin`.
- Overview charts, recent activity, appointments, and live queue controls.
- Payment confirmation and refund recording.
- Full CRUD for services, hairstyles, **barbers** (photo upload + show/hide photo), offers, reviews, and gallery.
- Business hours, holidays, blocked slots, shop settings, audit log, and JSON backup export.
- One-time **Super Admin claim** flow on a fresh install.

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, lucide-react, chart.js |
| Backend | Node.js, Express 4, `tsx`, `dotenv` |
| Realtime | Server-Sent Events (`/api/events`) |
| Data | Versioned JSON store (`data/kamal-store.json`) + uploaded images in `data/uploads/` |
| Auth | Hashed passwords, opaque session cookies, CSRF origin checks, rate limiting |

Client and server share types from `shared/types.ts`.

---

## Project structure

```text
server.ts                 Express API, auth, OAuth, Vite dev / static hosting
server/
  availability.ts         Slot calculations, queue snapshots, Kathmandu time
  security.ts             Sessions, cookies, CSRF, uploads, rate limits
  store.ts                JSON persistence, seed data, uploads directory
shared/types.ts           Types shared by client and server
src/
  App.tsx                 Routing, bootstrap, session, realtime events
  pages/                  Public pages, auth, booking, queue, dashboards, admin
  components/             Layout, charts, SafeImage/BarberPhoto
  lib/                    API client, translations, router, time helpers
data/                     Runtime data and uploaded images (generated)
database/schema.sql       Optional MySQL schema for Laragon setups
docs/LARAGON_SETUP.md     Apache alias / Laragon routing guide
```

---


## Project Screenshots
#Homepage
<img width="1887" height="876" alt="image" src="https://github.com/user-attachments/assets/4cc8816a-9ef1-4ca6-99e8-3d4fc11cd8a7" />

## Booking Page 
<img width="1777" height="880" alt="image" src="https://github.com/user-attachments/assets/727cd066-1dc5-45a1-9bf7-47d1411f94cf" />

##Team 
<img width="1775" height="862" alt="image" src="https://github.com/user-attachments/assets/8131e13f-3847-4bc1-b0de-e337a0f5c93b" />

## Admin Login Page 

<img width="1912" height="865" alt="image" src="https://github.com/user-attachments/assets/54f074c9-23ef-45b6-bb18-bafdbe140b08" />

## Customer Signup Page 
<img width="1911" height="881" alt="image" src="https://github.com/user-attachments/assets/ceeee06c-22a4-4695-a8a2-171242e184c3" />

## Admin Dashboard 

<img width="1907" height="876" alt="image" src="https://github.com/user-attachments/assets/1d2bae2a-5ab8-483b-9bbe-b2668759c02d" />






## Getting started

### Prerequisites
- Node.js 20+ (or Node 22.6+ if you want to run `npm run start` directly on `.ts` files)
- npm

### Install and run

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The Express server hosts both the API and the Vite dev app on the same port.

To stop the server, press `Ctrl+C`.

### Production build

```bash
npm run build
npm run start
```

Set `NODE_ENV=production` before `npm run start` so Express serves `dist/` instead of the Vite dev middleware.

### First-time admin setup

1. Open <http://localhost:3000/admin>.
2. On a fresh install, choose **Claim Admin Access** and set the Super Admin password.
3. Or set `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD` in `.env` before starting the server.

---

## Environment variables

Copy the template and fill in only what you need:

```bash
cp .env.example .env       # macOS / Linux
Copy-Item .env.example .env  # Windows PowerShell
```

`.env` is git-ignored. Restart the server after changing it.

| Variable | Purpose | Notes |
| --- | --- | --- |
| `PORT` | Server port | Defaults to `3000` |
| `APP_URL` | Public base URL | Used for OAuth callback and generated links |
| `SESSION_SECRET` | Session signing secret | Auto-generated in memory if omitted; set it in production |
| `ADMIN_EMAIL` | Super Admin email | Defaults to `kamalhair12@gmail.com` |
| `ADMIN_INITIAL_PASSWORD` | Optional bootstrap password | Omit to claim access through `/admin` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Google button is hidden until this **and** the secret are set |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Keep private |
| `GOOGLE_REDIRECT_URI` | Allowed callback URL | Recommended: `http://localhost:3000/api/auth/google/callback` |
| `ESEWA_MERCHANT_CODE`, `ESEWA_SECRET_KEY`, `ESEWA_ENV` | eSewa payments | `sandbox` or `production` |
| `KHALTI_SECRET_KEY`, `KHALTI_ENV` | Khalti payments | `sandbox` or `production` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Password-reset emails | Optional |
| `GEMINI_API_KEY` | Reserved for AI features | Not used by the current interface |

### Enabling Google sign-in

1. In **Google Cloud Console**, create an OAuth 2.0 **Web application** client.
2. Add this exact **Authorized redirect URI**:
   `http://localhost:3000/api/auth/google/callback`
   (add your production URL too when deploying).
3. Put the client ID and secret in `.env`:
   ```env
   GOOGLE_CLIENT_ID=your-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
   APP_URL=http://localhost:3000
   ```
4. Restart `npm run dev` and hard-refresh `/login`. The **Continue with Google** button appears automatically.

If the credentials are missing, the button stays hidden and customers simply use email/password — no technical error is shown.

---

## Routes

| Path | Description |
| --- | --- |
| `/` | Home |
| `/about`, `/services`, `/hairstyles`, `/team`, `/gallery`, `/offers`, `/contact` | Public pages |
| `/book` | Appointment booking |
| `/queue` | Live shop queue |
| `/login`, `/register`, `/forgot-password` | Customer authentication |
| `/dashboard` | Customer dashboard (sign-in required) |
| `/admin` | Admin portal (admin role required) |

The router also accepts Laragon-style prefixes such as `/kamal-hair-cutting/admin` and `/kamal-haircutting/login`; see `docs/LARAGON_SETUP.md` for the Apache alias configuration.

---

## Data and backups

- Shop data lives in `data/kamal-store.json` and is written transactionally by the server.
- Uploaded images are saved to `data/uploads/` and served from `/api/uploads/:filename`.
- Admins can download a clean JSON snapshot from **Admin → Backup** or `GET /api/admin/backup`.
- `database/schema.sql` is provided for optional Laragon/MySQL setups; the running app itself uses the JSON store.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite in development mode |
| `npm run build` | Build the production frontend into `dist/` |
| `npm run start` | Start the server (serves `dist/` when `NODE_ENV=production`) |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run preview` | Vite preview server |
| `npm run clean` | Remove `dist/` and generated `server.js` |

---

## Security notes

- Passwords and session tokens are hashed; sessions use `HttpOnly` cookies.
- Mutating requests are checked against the request origin (CSRF guard).
- Login, registration, admin claim, contact, and forgot-password endpoints are rate-limited.
- Uploaded images are type- and size-checked before being written to disk.
- Keep `.env` and `data/` out of version control in production deployments.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Google button not visible | Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`, then restart the server. |
| `redirect_uri_mismatch` from Google | The URI in `.env` must exactly match an Authorized redirect URI in Google Cloud Console. |
| Port `3000` already in use | Set `PORT` in `.env` and use the new port in the browser. |
| Changes to `.env` not applied | Restart `npm run dev`. |
| Blank page under Laragon | Check the aliases in `docs/LARAGON_SETUP.md`. |

## Business Information

- **Business:** Kamal Hair Cutting
- **Location:** Sanibheri–Simli, Rukum West, Nepal
- **Phone:** +977 9829839069
- **Email:** kamalhair12@gmail.com

## Security Notice

- Never commit `.env` files or secret credentials.
- Runtime customer data and uploaded files should remain private.
- Configure Google OAuth credentials before enabling Google Sign-In.
