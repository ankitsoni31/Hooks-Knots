# Hooks & Knots

[![React](https://img.shields.io/badge/React-19-blue.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-purple.svg)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-blue.svg)](https://www.typescriptlang.org/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-orange.svg)](https://www.mysql.com/)

Welcome to **Hooks & Knots** — a full-stack e-commerce application for a handmade crochet studio featuring a React storefront, an Express + MySQL REST API, a secure admin dashboard, and a zero-fee **UPI QR manual payment & verification system**.

## Overview

Hooks & Knots runs end-to-end inside your own website with zero payment-gateway fees:
- **Public Storefront (`src/`):** Responsive desktop & mobile shopping experience with distinct crochet product photography, visible Add to Cart & Buy Now actions, search, wishlist, persisted cart, coupon codes, multi-step UPI QR checkout (including mobile **Open UPI App** deep-link and **Download / Save QR** for gallery scan), payment screenshot upload, and customer order tracking.
- **Admin Dashboard (`admin/`):** Mobile-responsive admin panel (with slide-over mobile drawer) for managing categories, products, coupons, customers, orders, UPI & instant owner alert settings, and manual UPI payment verification/rejection with screenshot preview and audit logs.
- **Backend API (`backend/`):** Express 5 + TypeScript REST API with Zod validation, JWT role isolation, magic-byte file validation, transactional stock deduction, configurable proof storage, instant owner email/webhook alerts on proof submission, and Nodemailer HTML notifications.
- **Database (`database/`):** MySQL 8.0 relational schema with non-destructive migrations.
- **E2E & Backend Tests (`tests/e2e/`, `backend/tests/`):** Playwright end-to-end tests and Node test runner verification.

## Tech Stack

- **Storefront & Admin:** React 19, Vite 8, TailwindCSS v4, TypeScript, Framer Motion, Lucide React, Zustand, React Router 7, Axios.
- **Backend:** Node.js, Express 5, TypeScript, Zod, JWT, MySQL2, Multer, QRCode, Nodemailer, Helmet, express-rate-limit.
- **Testing:** Playwright & `node:test`.

## Architecture & Project Structure

```
hooks-knots/
├── src/                      # Public Storefront (Vite + React, port 5173)
├── admin/                    # Admin Dashboard (Vite + React, port 5174)
├── backend/                  # Express REST API (Node + TypeScript, port 5000)
├── database/                 # MySQL Schema, Seeds, and Migrations
├── tests/                    # Playwright E2E Tests & Mock Test Server
├── DEPLOYMENT.md             # Zero-Cost Production Deployment Guide
└── playwright.config.ts      # Playwright Configuration
```

## Security Notes

- Never commit `.env`, `backend/.env`, `admin/.env`, credentials, or `backend/private_storage/`.
- Payment proof screenshots are **never** exposed under `/uploads`. They are validated via MIME type + file magic bytes (`JPEG`, `JPG`, `PNG`, `WEBP`, max 5 MB) and accessed exclusively through the admin-authenticated `GET /api/admin/payments/:id/proof` endpoint.
- Stock is **never** deducted at checkout creation. Inventory is deducted transactionally (`FOR UPDATE` row locking) **exactly once** when an administrator manually verifies the payment.
- `database/seed.sql` includes a development-only admin user — remove or change credentials in production.

## Setup Instructions

### 1. Prerequisites

- Node.js `v18+` (tested on `v24.11.1`)
- MySQL `8.0+`

### 2. Environment Setup

Copy the example environment files and populate your local values:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp admin/.env.example admin/.env
```

In `backend/.env`, configure at minimum:
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `JWT_SECRET`
- `UPI_ID` (your merchant VPA, e.g. `yourname@okaxis`), `UPI_BUSINESS_NAME`, or `UPI_QR_IMAGE_URL` (also editable in Admin -> Settings)
- `OWNER_ALERT_EMAIL` and `OWNER_WEBHOOK_URL` (optional instant owner notifications whenever a customer submits payment proof; also editable in Admin -> Settings)
- `PAYMENT_PROOF_STORAGE_PROVIDER` (`local` for dev/persistent disk, `database` or `cloudinary` for stateless/ephemeral hosts)

### 3. Database Setup & Migration

**Fresh installation:**
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p hooks_knots < database/seed.sql
```

**Upgrading an existing database (preserves all existing orders & historical payment rows):**
```bash
mysql -u root -p hooks_knots < database/migrate_upi_manual.sql
```
Or via the TypeScript migration script from `backend/`:
```bash
npm --workspace=backend run build
node backend/dist/migrate-upi.js
```

### 4. Installation

```bash
npm install
```

### 5. Running the Application Locally

Run the three processes in separate terminals from the project root:

```bash
# 1. Backend API (http://localhost:5000)
npm run server

# 2. Admin Dashboard (http://localhost:5174)
npm run admin

# 3. Public Storefront (http://localhost:5173)
npm run dev
```

Health check: `GET http://localhost:5000/api/health`

### 6. Building & Testing

**Build all workspaces:**
```bash
npm run build
npm --workspace=backend run build
npm --workspace=admin run build
```

**Run backend unit/workflow tests:**
```bash
node --test backend/tests/upi-workflow.test.mjs
```

**Run Playwright E2E tests (isolated test server mode with mock email/storage):**
```bash
PW_MOCK_BACKEND=true npx playwright test
```

**Run Playwright E2E tests against live local MySQL + servers:**
```bash
npx playwright test
```

## Manual UPI QR Payment Workflow

1. Customer completes Customer Info (Step A) and Delivery Info (Step B) and reviews the Order Summary (Step C).
2. Backend validates inputs with Zod, computes product totals, coupon discounts, and shipping strictly from MySQL, and creates an order in `PENDING` state (`stock_deducted = FALSE`) alongside a `PENDING` `UPI_MANUAL` payment record.
3. Storefront displays a dynamic amount-specific UPI QR code (`upi://pay?...&am=<exact_total>&cu=INR`), business name, UPI ID, and mobile UPI app launch link.
4. Customer pays via any UPI app, uploads the payment screenshot (`.jpg`/`.jpeg`/`.png`/`.webp`, max 5 MB), optionally enters the UPI reference ID, reviews everything, and submits.
5. Backend validates file magic bytes, stores the screenshot securely, sets payment status to `VERIFICATION_PENDING` (keeping the order `PENDING`), writes `payment_audit_logs`, and sends the **Order Received — Awaiting Verification** email.
6. Admin reviews the payment & authenticated screenshot preview in **Admin -> Payments**:
   - **Verify:** Locks rows transactionally, checks stock, deducts stock once, sets `orders.status = 'CONFIRMED'` (`stock_deducted = TRUE`) and `payments.payment_status = 'VERIFIED'`, records admin ID & timestamp, and sends the **Payment Confirmed** email.
   - **Reject:** Sets `payments.payment_status = 'REJECTED'` with a rejection reason, keeps the order `PENDING` without deducting stock, and sends the **Payment Verification Update** email with resubmission instructions.

For production hosting on free tiers, see [DEPLOYMENT.md](./DEPLOYMENT.md).
