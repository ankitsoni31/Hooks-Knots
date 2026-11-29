# Hooks & Knots

[![React](https://img.shields.io/badge/React-19-blue.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-purple.svg)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-blue.svg)](https://www.typescriptlang.org/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-orange.svg)](https://www.mysql.com/)

**Hooks & Knots** is a full-stack handmade crochet e-commerce application built with a React storefront, a mobile-responsive Admin Dashboard, and an Express + MySQL 8 REST API featuring a zero-gateway-fee **Manual UPI QR Payment & Verification System**.

---

## Features at a Glance

### Customer Storefront (`src/`)
- **Handcrafted Catalog, Detail & Search:** Category browsing, keyword search, distinct crochet product photography across all 10 active products, `/product/:slug` detail pages with image gallery, **Yarn Palette / Wrapping / Handwritten Gift Note** customizations, and responsive mobile product cards with always-visible **Add to Cart** and **Buy Now** actions.
- **Verified Customer Reviews & Photo Testimonials:** Customers can submit star ratings and photo reviews (automatically badged **Verified Buyer** for confirmed orders and moderated in Admin).
- **Wishlist & Back-in-Stock Waitlist:** Save favorite handmade items to `/wishlist` and subscribe to automated restock email alerts when sold-out pieces return.
- **Public Guest Order Tracking (`/track-order`):** Track live order & payment verification timelines using just **Order Number + Email/Phone** and resubmit rejected UPI proof directly.
- **Legal, Policies & Bulk Inquiries:** Dedicated pages for `/shipping-policy`, `/refund-policy`, `/privacy-policy`, and `/custom-orders` (wedding/event/corporate bulk quote requests).
- **Responsive Cart & Coupons:** Mobile-optimized shopping cart preserving item personalizations, quantity controls, and real-time coupon validation.
- **3-Step Dynamic UPI QR & Mobile UPI Intent Checkout (`/checkout`):**
  1. **Customer & Delivery Details:** Validated client- and server-side (Zod).
  2. **Dynamic UPI QR & UPI Intent Payment:** Server-generated order-specific NPCI UPI payment payload (`upi://pay?pa=...&pn=...&tr=...&tn=...&am=<server_total>&cu=INR`) with device-aware experience:
     - **Android:** Prominent **"Pay by any UPI app"** generic `upi://pay` launcher, supported app-specific links, return-from-app prompt (**"Have you completed the payment?"**), and graceful missing-app fallback.
     - **iOS:** Prominent dynamic QR with scan-from-another-device fallback plus validated app-specific deep links (`gpay://upi/pay`, `phonepe://pay`, `paytmmp://pay`).
     - **Desktop:** Prominent dynamic QR scan, **Download / Save QR**, and copyable UPI ID, exact amount, and payment reference (`tr`).
     - **Proof Upload:** Optional UTR / transaction reference ID (with cross-order replay protection) and validated screenshot upload (`JPEG`, `JPG`, `PNG`, `WEBP`, up to 5 MB).
  3. **Final Review & Submit:** Explicit pre-submit summary, duplicate submission protection, and non-confirming confirmation page (**Payment Verification Pending**).
- **Order History & Resubmission (`/profile`):** View order/payment statuses and securely resubmit payment proof (`?resubmit=<orderId>`) if rejected by the store owner.

### Admin Dashboard (`admin/`)
- **Mobile-Responsive Navigation:** Desktop sidebar + collapsible mobile slide-over drawer, responsive cards/tables, and touch-friendly modals.
- **Payment Verification Queue (`/payments`):** Filter by verification status, search by order number, UTR, payment reference (`tr`), or customer, view initiation method (`UPI QR` / `UPI Intent`), inspect authenticated payment screenshot previews, and verify (with confirmation dialog) or reject (with required reason) payments with full audit history.
- **Reviews Moderation (`/reviews`) & Bulk Inquiries (`/inquiries`):** Approve/reject/delete customer reviews and manage wedding/corporate custom order requests (`NEW` -> `IN_PROGRESS` -> `QUOTED` -> `CLOSED`).
- **Inventory & Order Operations:** Manage categories, products (multi-image uploads + automatic restock waitlist emails when stock increases from 0), coupons, customers, and order fulfillment (`PENDING` -> `CONFIRMED` -> `PROCESSING` -> `SHIPPED` -> `DELIVERED` / `CANCELLED`) including item customization details.
- **Live UPI QR Inspector & Settings (`/settings`):** Upload & inspect an existing merchant QR image (auto-extracting `pa`, `pn`, `mc`, and static vs fixed-amount validation), configure Merchant UPI ID (VPA), display name, optional Merchant Category Code (`mc`), optional reference QR image URL, Owner Alert Email, and Discord/Slack/Telegram-relay Webhook URL directly from the UI.

### Backend API & Reliability (`backend/`)
- **Authoritative Server Pricing:** Product totals, coupon discounts, and shipping charges are calculated strictly from MySQL — client-submitted prices are never trusted.
- **Safe Inventory Concurrency:** Stock is **never** deducted at checkout creation; it is locked (`SELECT ... FOR UPDATE`) and deducted transactionally **exactly once** when an admin verifies payment, rolling back (`409 Conflict`) if stock is insufficient.
- **Private Proof Storage:** Configurable `PAYMENT_PROOF_STORAGE_PROVIDER` (`local`, `database`, `cloudinary`, `mock`) with MIME + magic-byte verification and UUID filenames. Proofs are never exposed statically.
- **Strict Auth Isolation:** Separate JWT token scopes for customers, admins, and guest checkout `orderAccessToken`.
- **Emails & Instant Owner Alerts:** Nodemailer HTML templates (**Order Received — Awaiting Verification**, **Payment Confirmed**, **Payment Rejected**, plus **Owner New Proof Alert** email and non-blocking webhook alert).

---

## Tech Stack

- **Storefront & Admin:** React 19, Vite 8, TailwindCSS v4, TypeScript, Framer Motion, Lucide React, Zustand, React Router 7, Axios.
- **Backend:** Node.js, Express 5, TypeScript, Zod, JWT, bcrypt, MySQL2, Multer, QRCode, Nodemailer, Helmet, express-rate-limit.
- **Database & Testing:** MySQL 8.0, Playwright E2E, Node built-in test runner (`node:test`).

---

## Project Structure

```text
Hooks-Knots-main/
├── src/                      # Public Storefront (Vite + React, port 5173)
├── admin/                    # Admin Dashboard (Vite + React, port 5174)
├── backend/                  # Express + TypeScript REST API (port 5000)
│   ├── setup_db.js           # One-step MySQL schema/seed/migration + image sync script
│   └── tests/                # Backend workflow unit tests (node:test)
├── database/                 # MySQL schema.sql, seed.sql & non-destructive migrations
│   ├── schema.sql
│   ├── seed.sql
│   ├── migrate_upi_manual.sql
│   └── migrate_upi_dynamic_intent.sql
├── public/images/            # Storefront & curated product studio imagery
├── src/lib/upiIntent.ts      # Platform detection, validated UPI URI schemes & intent fallback
├── tests/                    # Playwright E2E tests & isolated mock API server
├── DEPLOYMENT.md             # Zero-cost production deployment guide
└── package.json              # Root scripts & npm workspaces (admin, backend)
```

---

## Local Setup & Development

### 1. Prerequisites
- **Node.js** `v18+` (tested on `v24.11.1`)
- **MySQL** `8.0+`

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy the example files (never commit real `.env` files):

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp admin/.env.example admin/.env
```

Key `backend/.env` variables:
- **Database:** `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`
- **Auth & CORS:** `JWT_SECRET`, `CORS_ORIGIN`, `PORT`
- **UPI & Store:** `UPI_ID` (e.g. `yourmerchant@okaxis`), `UPI_BUSINESS_NAME`, `UPI_MERCHANT_CODE` (optional 4-digit MCC), `UPI_QR_IMAGE_URL` (optional admin reference), `ORDER_PAYMENT_EXPIRY_HOURS` (default `24`), `SHIPPING_CHARGE`
- **Owner Instant Alerts (optional):** `OWNER_ALERT_EMAIL`, `OWNER_WEBHOOK_URL`, `ADMIN_DASHBOARD_URL`
- **Proof Storage:** `PAYMENT_PROOF_STORAGE_PROVIDER` (`local` for dev, `database` or `cloudinary` for ephemeral cloud hosts)
- **Email:** `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM`, `EMAIL_MOCK_MODE` (`true` logs emails to console locally)

### How to Add or Change Your Merchant UPI QR Code

Never hardcode your personal or merchant UPI ID, QR image file, or credentials into tracked source files. Configure your merchant QR using either option below:

1. **Fastest — 1-Step QR Replacement in Admin Dashboard (`Admin → Settings → UPI Payment Configuration` or the `Change UPI QR` shortcut on Dashboard / Payments):**
   - Sign in to the Admin Panel (`/settings`).
   - **Drag & drop**, **paste (`Ctrl+V`)**, or **click Choose / Replace QR Image** to upload any Google Pay, PhonePe, Paytm, or BHIM QR screenshot (`PNG`, `JPG`, or `WEBP`) — or paste a `upi://pay?pa=...` link and click **Apply Link**.
   - The built-in QR inspector (`jsqr` client + server verification) extracts the **Merchant UPI ID (`pa`)**, **Display Name (`pn`)**, and **Merchant Code (`mc`)** if present, and checks whether the QR contains a fixed `am` amount.
   - With **Auto-activate immediately** checked (default), it saves straight to MySQL `store_settings` in one step — storefront checkout switches immediately.
   - A **Live Dynamic Checkout QR Preview** (`₹499.00` sample) appears beside the form so you can scan and verify the recipient details with your phone right away.
   - *Note on Fixed-Amount QRs:* If an uploaded QR encodes a fixed `am` parameter, the fixed image itself is never displayed across variable-amount customer orders; only the verified VPA (`pa`), display name, and `mc` are used to generate per-order dynamic QRs.

2. **Fallback — Via Environment Variables (`backend/.env`):**
   - Copy `backend/.env.example` to `backend/.env` and set:
     ```env
     UPI_ID=yourmerchant@bank
     UPI_BUSINESS_NAME=Hooks & Knots
     UPI_MERCHANT_CODE=
     UPI_QR_IMAGE_URL=
     ORDER_PAYMENT_EXPIRY_HOURS=24
     ```
   - Restart the backend server. Whenever `store_settings` has no saved override in the database, `UPI_ID`, `UPI_BUSINESS_NAME`, and `UPI_MERCHANT_CODE` from `backend/.env` are used to generate dynamic QRs and UPI Intents.

3. **Merchant Category Code (`mc`) Note:**
   - Verified business/merchant accounts (e.g., Google Pay for Business) include a 4-digit `mc` code. Enter it in **Merchant Code / MCC (Optional)** if present on your merchant QR.
   - Standard personal VPAs without `mc` work for dynamic QR scanning across UPI apps, while some Android banks/UPI apps may enforce P2P limits or show warnings on browser-launched web intents.

### 4. Initialize Database & Product Images
**Option A — One-step initializer (recommended for fresh setup):**
```bash
cd backend && node setup_db.js
```
Creates the database if missing, applies `schema.sql`, `seed.sql`, `migrate_phase6.sql`, `migrate_upi_manual.sql`, `migrate_upi_dynamic_intent.sql`, `migrate_phase7_features.sql`, `migrate_category_image.sql`, `migrate_instagram_gallery.sql`, and copies `public/images/*` into `uploads/`.

**Option B — Manual SQL commands (or upgrading an existing DB safely):**
```bash
# Fresh install:
mysql -u root -p < database/schema.sql
mysql -u root -p hooks_knots < database/seed.sql

# Non-destructive upgrade on an existing DB (preserves historical orders & payments):
mysql -u root -p hooks_knots < database/migrate_upi_manual.sql
mysql -u root -p hooks_knots < database/migrate_upi_dynamic_intent.sql
mysql -u root -p hooks_knots < database/migrate_phase7_features.sql
```
Or run the compiled TypeScript migration script:
```bash
npm --workspace=backend run build
node backend/dist/migrate-upi.js
```

> **Note:** `database/schema.sql` / `database/seed.sql` include development-only sample accounts. Change or remove default credentials before deploying to production.

### 5. Run Locally
Start the three apps in separate terminals from the repository root:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run server

# Terminal 2 — Admin Dashboard (http://localhost:5174)
npm run admin

# Terminal 3 — Public Storefront (http://localhost:5173)
npm run dev
```

Health check: `GET http://localhost:5000/api/health`

**Real-Device USB Testing (Android):**
```bash
adb reverse tcp:5173 tcp:5173
adb reverse tcp:5000 tcp:5000
```
Then open `http://localhost:5173` on your phone browser to test dynamic QR scanning and native Android `"Pay by any UPI app"` launches against your local API.

---

## Dynamic UPI QR & Mobile UPI Intent Architecture

### URI Format & Parameter Encoding
Every eligible `PENDING` order receives a server-generated, RFC 3986-encoded UPI URI (`%20` for spaces, never `+`) with no customer PII or merchant secrets:

```text
upi://pay?pa=merchant@bank&pn=Hooks%20%26%20Knots&tr=HK202611291024P1&tn=Order%20HK-20261129-1024&am=1249.00&cu=INR
```
*(Optional `mc=<MCC>` is included automatically when a Merchant Category Code is configured.)*

### Device-Aware Checkout Behaviour

| Platform | Primary Experience | Secondary / Fallback |
| :--- | :--- | :--- |
| **Android Mobile** | Prominent **"Pay by any UPI app"** generic `upi://pay?...` intent button | App-specific links (`tez://`, `phonepe://`, `paytmmp://`), Dynamic QR + Download QR, visibility-based return prompt (**"Have you completed the payment?"**), and 2.2 s missing-app fallback notice |
| **iOS / iPadOS** | Prominent **Dynamic QR** + scan-from-another-device / gallery-scan instructions | Validated app-specific links (`gpay://upi/pay?...`, `phonepe://pay?...`, `paytmmp://pay?...`) with manual return reminder (Android's generic `upi://` picker is not rendered on iOS) |
| **Desktop** | Prominent **Dynamic QR** scan + **Download / Save QR** | Copyable Merchant UPI ID, exact decimal amount, and order payment reference (`tr`), with no unusable mobile-app redirect button |

---

## Core API Overview

| Group | Endpoint Highlights |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Catalog & Coupons** | `GET /api/categories`, `GET /api/products`, `POST /api/coupons/validate` |
| **Customer & Checkout** | `POST /api/auth/user/*`, `POST /api/orders`, `GET /api/payments/upi/config`, `POST /api/payments/upi/initiate`, `POST /api/payments/upi/submit` |
| **Admin Auth & Settings** | `POST /api/auth/login`, `GET /api/admin/dashboard`, `GET/PUT /api/admin/settings/upi`, `POST /api/admin/settings/upi/qr-image`, `POST /api/admin/settings/upi/parse-uri` |
| **Admin Verification** | `GET /api/admin/payments`, `GET /api/admin/payments/:id/proof`, `POST /api/admin/payments/:id/verify`, `POST /api/admin/payments/:id/reject` |

---

## Building & Testing

**Build all workspaces:**
```bash
npm run build
npm --workspace=admin run build
npm --workspace=backend run build
```

**Run backend unit & workflow tests:**
```bash
npm run test:backend
```

**Run Playwright E2E suite (isolated mock server mode):**
```bash
# Windows PowerShell:
$env:PW_MOCK_BACKEND="true"; npx playwright test

# macOS/Linux:
PW_MOCK_BACKEND=true npx playwright test
```

**Run Playwright E2E suite against live local MySQL + servers:**
```bash
npm run test:e2e
```

---

## Manual UPI QR & Intent Payment Lifecycle

1. Customer completes Customer & Delivery Info and confirms the server-calculated Order Summary -> backend creates a `PENDING` order (`stock_deducted = FALSE`, `payment_expires_at` window) and `PENDING` `UPI_MANUAL` payment record with a unique `upi_reference` (`tr`).
2. Checkout displays the **Order Amount Card**, device-appropriate UPI action (**Pay by any UPI app** on Android / validated app links + QR fallback on iOS / Dynamic QR-first on Desktop), **Download / Save QR**, copyable UPI ID/amount/ref, and payment confirmation uploader. Both QR and UPI Intent reference the exact same `orderId` and `upi_reference`.
3. Clicking a UPI Intent logs `INITIATED_INTENT` via `POST /api/payments/upi/initiate` (rate-limited, ownership-checked) without ever marking the payment verified. On return, **"Have you completed the payment?"** guides the customer to enter their UTR and upload a screenshot.
4. Upon screenshot submission (`POST /api/payments/upi/submit`), backend checks order eligibility/expiry, prevents duplicate order submissions and cross-order UTR replay (`409 Conflict`), validates file magic bytes, stores the proof privately, transitions payment to `VERIFICATION_PENDING` (keeping order `PENDING`), writes `payment_audit_logs`, emails the customer (**Order Received — Awaiting Verification**), and triggers optional instant email/webhook alerts to the owner.
5. Owner reviews the initiation method (`UPI QR` / `UPI Intent`), `upi_reference`, UTR, and screenshot in **Admin -> Payments**:
   - **Verify:** Locks rows transactionally, validates and deducts stock once, sets order `CONFIRMED` and payment `VERIFIED`, logs admin ID & timestamp, and emails the customer (**Payment Confirmed**).
   - **Reject:** Records rejection reason (`payments.payment_status = 'REJECTED'`), refreshes the resubmission expiry window, leaves stock untouched and order unconfirmed, and emails resubmission steps to the customer.

---

## Security & Production Deployment

- Never commit `.env`, `backend/.env`, `admin/.env`, `uploads/`, `backend/private_storage/`, real merchant QR images, or live credentials.
- Change all seeded sample/dev credentials (`admin@example.com`, `admin@gmail.com`, `user@gmail.com`) and generate a strong `JWT_SECRET` before deploying to production.
- Payment proofs are gated behind `GET /api/admin/payments/:id/proof` (admin JWT required) and never placed in `/uploads`.
- Dynamic payment payloads return `upi: null` for invalid, expired, cancelled, or already verified/submitted orders.
- For step-by-step free-tier deployment instructions (Vercel/Cloudflare Pages + Render/Koyeb + Aiven/TiDB MySQL + DB/Cloudinary proof storage), see **[DEPLOYMENT.md](./DEPLOYMENT.md)**.
