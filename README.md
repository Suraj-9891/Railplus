# RailPulse — Next-Gen Railway Tatkal Booking Assistance Platform

Production-grade MERN stack platform integrating **RailKit** (`railkit@6.0.5`) for live Indian Railways data, **Razorpay** for backend-verified payments and refunds, **Redis** for caching and rate limiting, **Socket.IO** for real-time notifications, and an **Authorized Booking Provider Adapter** (`IBookingProviderAdapter`) for compliant ticket reservation.

---

## Architecture & RailKit Integration Scope

RailKit (`https://api.railkit.in`, authenticated via `x-api-key`) is an Indian Railways read-only data & tracking SDK.

### Supported by RailKit (`server/src/integrations/railkit/railkitClient.js`)
- **Train Search**: `searchTrainBetweenStations`, `trainByNumber`, `trainsByName`
- **Station Search & Metadata**: `stationsByName`, `stationByCode`, `stationAmenities`, `liveAtStation`, `trainTimetableAtStation`
- **Train Schedule**: `getTrainInfo`
- **Live Running Status & Delays**: `trackTrain`, `trackTrainV2`, `getLiveTrainMap`, `getTrainDelays`, `getTrainHistory`, `cancelList`
- **Seat & Tatkal Availability**: `getAvailability(..., quota='TQ'|'GN'|'LD'|'SS')`
- **Fare Enquiry**: `fareLookup`
- **PNR Status**: `checkPNRStatus`

### Delegated to `IBookingProviderAdapter` (`server/src/integrations/bookingProvider/`)
Because RailKit does not provide transactional IRCTC reservation/issuance, cancellation, or refunds, transactional workflows are isolated behind a documented adapter interface:
- `AuthorizedPartnerAdapter`: Signed HMAC-SHA256 REST client for a licensed IRCTC B2B PSP (`BOOKING_PROVIDER_MODE=authorized_partner`).
- `SandboxBookingAdapter`: Strictly gated QA/local testing mode (`BOOKING_PROVIDER_MODE=sandbox`) issuing `000...` sandbox PNRs and badged in the UI as **SANDBOX TEST MODE**.

---

## Key Features
- **Security**: Helmet, CORS whitelist, MongoDB injection sanitization, XSS stripping, Redis rate limiting, HTTP-only JWT access/refresh cookies, bcrypt password hashing, AES-256-GCM encrypted passenger government IDs, Razorpay HMAC-SHA256 signature & webhook verification, RBAC (`customer`, `support_agent`, `admin`), immutable official confirmations, and audit logs.
- **Tatkal Compliance**: Enforces official IST windows (`10:00 AM` AC / `11:00 AM` Non-AC, 1 day prior to origin departure, max 4 Tatkal passengers per PNR), zero guarantee claims, and zero CAPTCHA/bot bypassing.
- **User Dashboard**: 5 KPI widgets, My Bookings, Upcoming Journeys, History, Live PNR Status, Saved Passengers, Saved Routes, Payments & Receipts, Refunds, Real-Time Socket.IO Notifications, Multi-Device Session Management, and Support Tickets.
- **Admin Dashboard**: Recharts Revenue & Booking Analytics, User & RBAC Management, Booking & Failure Monitor, Payments & Refunds, Service Fee & Tatkal Settings, API Health & Telemetry (`APILogs`), Support Desk, Broadcast Alerts, and Audit Logs.
- **API Docs**: Interactive OpenAPI / Swagger UI at `/api/docs`.

---

## Local Development Setup

### 1. Prerequisites
- Node.js 20+ (tested on Node v22.12.0)
- MongoDB Atlas URI or local Docker (`docker-compose.yml`)
- Redis Cloud URI or local Docker (`docker-compose.yml`)

### 2. Environment Variables
Copy `.env.example` to `.env` (and `client/.env.example` to `client/.env`):
```bash
cp .env.example .env
cp client/.env.example client/.env
```
Populate `RAILKIT_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `MONGODB_URI`, `REDIS_URL`, `EMAIL_*`, `CLOUDINARY_*`, and `PII_ENCRYPTION_KEY`.

### 3. Install & Run
```bash
# Start MongoDB & Redis via Docker
docker compose up -d mongo redis

# Install dependencies
npm install
npm --prefix server install
npm --prefix client install

# Run full-stack dev mode
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`
- Swagger Docs: `http://localhost:5000/api/docs`
- Health Check: `http://localhost:5000/api/v1/health/deep`

---

## Testing
```bash
# Backend unit & integration tests (Vitest + Supertest + MongoMemoryServer)
npm run test:server

# Frontend component & guard tests (Vitest + React Testing Library)
npm run test:client

# Lint & Production Build
npm run lint
npm run build

# End-to-End Playwright tests (requires running dev servers)
npm run test:e2e
```

---

## Production Deployment (Backend on Render + Frontend on Vercel)

### 1. Deploy Backend on Render (`https://dashboard.render.com`)
1. Click **New → Blueprint** (uses `render.yaml`) or **New → Web Service** connected to `Suraj-9891/Railplus`.
   - **Root Directory**: `server`
   - **Build Command**: `npm ci --omit=dev`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/v1/health`
2. Set required Environment Variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI` (MongoDB Atlas URI — allow Network Access `0.0.0.0/0` in Atlas)
   - `REDIS_URL` (`redis://default:...@host:port` without `redis-cli -u `)
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (32+ random chars)
   - `PII_ENCRYPTION_KEY` (64 hex chars: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`
   - `BOOKING_PROVIDER_MODE=sandbox` (switch to `authorized_partner` when using live IRCTC PSP + Razorpay credentials)
   - `RAILKIT_API_KEY`, plus optional `RAZORPAY_*`, `EMAIL_*`, `CLOUDINARY_*`, `FIREBASE_*`, `VAPID_*`
   - Set `CLIENT_URL` once Vercel deploys (Step 2 below).

### 2. Deploy Frontend on Vercel (`https://vercel.com`)
1. Import `Suraj-9891/Railplus` with **Root Directory**: `./` (`vercel.json` builds `client/dist`).
2. Add Environment Variables in Vercel:
   - `VITE_API_BASE_URL=/api/v1` (uses the same-origin `/api/:path*` rewrite in `vercel.json` to Render)
   - `VITE_SOCKET_URL=https://railplus.onrender.com`
   - `VITE_RAZORPAY_KEY_ID`, `VITE_FIREBASE_*`, `VITE_VAPID_PUBLIC_KEY`, `VITE_WHATSAPP_NUMBER`, `VITE_SOCIAL_*`
3. Deploy and copy your live Vercel URL (`https://<your-app>.vercel.app`).

### 3. Connect & Verify
1. Set `CLIENT_URL=https://<your-app>.vercel.app` in **Render → Environment** and redeploy.
2. Add `<your-app>.vercel.app` to **Firebase Console → Authentication → Settings → Authorized domains** for Google Sign-In.
3. Verify `https://<your-render-service>.onrender.com/api/v1/health/deep` returns `mongodb: "connected"` and `redis: "connected"`.
4. **Database Backup Strategy**: Enable MongoDB Atlas Cloud Backups and Redis Cloud daily RDB snapshots.

---

## Progressive Web App (PWA) & Web Push

RailPulse is built as an installable, offline-capable PWA using `vite-plugin-pwa` (`injectManifest`) and Workbox (`client/src/sw.js`).

### PWA Capabilities
- **Installable Standalone App**: Configured via `client/public/manifest.webmanifest` (`display: standalone`, `192x192`, `512x512`, `maskable`, and `180x180` Apple Touch icons).
- **Offline Fallback & Security**: Static assets and app shell load offline with a custom `/offline.html` fallback. Sensitive API routes (`/api/v1/auth`, `/api/v1/users`, `/api/v1/bookings`, `/api/v1/payments`, `/api/v1/admin`, `/socket.io`) are strictly `NetworkOnly` and never cached.
- **Controlled App Updates**: New Service Worker versions prompt the user with an **Update Now** banner and also can be checked manually inside **Profile Settings → App Installation & PWA Controls**.
- **Optional Web Push Notifications**: Generate VAPID keys and add them to `.env` and `client/.env`:
  ```bash
  npx web-push generate-vapid-keys
  ```
  Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` in `.env` and `VITE_VAPID_PUBLIC_KEY` in `client/.env`. Users opt in explicitly from Profile Settings.

### Installing on Devices
- **Android (Chrome / Edge)**: Tap **Install App** in the header/profile settings or browser menu → **Install app**.
- **iPhone / iPad (Safari)**: Tap **Share** → **Add to Home Screen**.
- **Windows / macOS (Chrome / Edge)**: Click the **Install App** button or address-bar install icon.
- **Production Requirement**: Service Workers and Web Push require **HTTPS** (handled automatically on Vercel / Render). `sw.js` and `manifest.webmanifest` are served with `Cache-Control: no-cache, no-store, must-revalidate` via `vercel.json` and `client/nginx.conf`.
