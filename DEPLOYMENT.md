# Hooks & Knots — Zero-Cost Production Deployment Guide

This guide documents how to deploy **Hooks & Knots** (`src/`, `admin/`, `backend/`, and MySQL) using free-tier cloud providers with **$0 payment-gateway fees** (UPI QR manual verification) and zero mandatory hosting subscriptions.

---

## 1. Recommended Free-Tier Architecture

| Component | Free-Tier Providers | Build Command | Output / Start Command |
| :--- | :--- | :--- | :--- |
| **Storefront (`src/`)** | Cloudflare Pages, Vercel, or Netlify | `npm run build` | `dist` (includes `public/_redirects` for SPA routing) |
| **Admin Panel (`admin/`)** | Cloudflare Pages, Vercel, or Netlify (separate project/subdomain) | `npm install && npm run build` (root dir: `admin`) | `admin/dist` (includes `admin/public/_redirects` for SPA routing) |
| **Backend API (`backend/`)** | Render (Free Web Service), Koyeb (Free), or Railway Trial | `npm install && npm --workspace=backend run build` | `node backend/dist/server.js` |
| **MySQL 8 Database** | Aiven Free MySQL, TiDB Cloud Serverless, or Railway/Clever Cloud | Apply `database/schema.sql` or `database/migrate_upi_manual.sql` | Managed MySQL 8+ with TLS (`DB_SSL=true`) |
| **Payment Proof Storage** | Built-in `database` provider (`payment_proof_files` table) OR Cloudinary Free (25 GB, `type=authenticated`) | Controlled via `PAYMENT_PROOF_STORAGE_PROVIDER` | Never relies on ephemeral container disk |
| **SMTP Email** | Brevo (300 free emails/day), Gmail App Password, or Resend SMTP | Configured via `EMAIL_*` env vars | Accurate delivery status tracking |

---

## 2. Critical Rule: Ephemeral Filesystems & Persistent Storage

Free-tier Node hosts (such as **Render Free** and **Koyeb Free**) use **ephemeral containers** — any file saved to local disk (`backend/private_storage` or `backend/uploads`) is **deleted** whenever the container restarts, redeploys, or wakes from sleep.

### Payment Proof Screenshots (`PAYMENT_PROOF_STORAGE_PROVIDER`)
Set one of the following persistent providers in production:
1. **`PAYMENT_PROOF_STORAGE_PROVIDER=database` (Recommended Zero-Setup Option)**
   - Stores validated payment screenshots (max 5 MB) inside the `payment_proof_files` table in your hosted MySQL database.
   - Works out-of-the-box on any free-tier Node host with zero additional accounts or API keys.
   - Screenshots remain completely private and are only served via `GET /api/admin/payments/:id/proof` to authenticated admins.
2. **`PAYMENT_PROOF_STORAGE_PROVIDER=cloudinary`**
   - Uploads screenshots to Cloudinary with `type=authenticated` (not publicly browseable) using `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
   - Ideal if your free MySQL database has a tight storage quota (e.g., 1 GB).
3. **`PAYMENT_PROOF_STORAGE_PROVIDER=local`**
   - Use **only** when running on a VPS or a paid host with a persistent volume mounted at `PAYMENT_PROOF_LOCAL_DIR` (e.g., `/var/data/payment-proofs`).

### Public Images (`UPLOADS_DIR` + `public_upload_files`)
- Product, category, Instagram gallery, review photos, and merchant UPI QR images save to `UPLOADS_DIR` (default `uploads/` at the repository root) **and** persist automatically in the `public_upload_files` MySQL table (`ensurePublicUploadsTable()` on startup backfills existing local files too).
- When `/uploads/...` is missing from local disk after an ephemeral container restart/redeploy, the backend transparently serves it from `public_upload_files` (with a fallback to repo-bundled `public/images/` for seeded assets).

---

## 3. Production Environment Variables

### Storefront (`.env` / hosting dashboard)
```env
VITE_API_URL=https://api.yourdomain.com/api
```

### Admin Dashboard (`admin/.env` / hosting dashboard)
```env
VITE_API_URL=https://api.yourdomain.com/api
```

### Backend (`backend/.env` / hosting dashboard)
```env
NODE_ENV=production
PORT=5000

# Hosted MySQL
DB_HOST=your-mysql-host
DB_PORT=3306
DB_USER=your-db-user
DB_PASSWORD=your-db-password
DB_NAME=hooks_knots
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=true

# Security
JWT_SECRET=generate-a-64-char-random-secret
JWT_EXPIRES_IN=1d
CORS_ORIGIN=https://your-storefront.vercel.app,https://your-admin.vercel.app

# UPI Merchant Configuration (or configure in Admin -> Settings)
UPI_ID=yourmerchant@okaxis
UPI_BUSINESS_NAME=Hooks & Knots
UPI_QR_IMAGE_URL=

# Persistent Payment Proof Storage
PAYMENT_PROOF_STORAGE_PROVIDER=database
PAYMENT_PROOF_MAX_SIZE_MB=5
# Optional if using cloudinary:
# CLOUDINARY_CLOUD_NAME=
# CLOUDINARY_API_KEY=
# CLOUDINARY_API_SECRET=
# CLOUDINARY_PAYMENT_PROOF_FOLDER=hooks-knots/payment-proofs

# Checkout & Support
SHIPPING_CHARGE=0
SUPPORT_EMAIL=support@yourdomain.com
SUPPORT_PHONE=

# Owner Instant Alerts (triggered when customer uploads payment proof)
OWNER_ALERT_EMAIL=owner@yourdomain.com
OWNER_WEBHOOK_URL=
ADMIN_DASHBOARD_URL=https://your-admin.vercel.app

# Email Delivery (Brevo HTTPS API recommended on Render Free; SMTP optional on paid/VPS)
BREVO_API_KEY=your-brevo-v3-api-key
BREVO_SENDER_EMAIL=verified-sender@yourdomain.com
BREVO_SENDER_NAME=Hooks & Knots
# Optional SMTP fallback (blocked on Render Free ports 25/465/587):
EMAIL_HOST=smtp-relay.brevo.com
EMAIL_PORT=587
EMAIL_USER=your-smtp-user
EMAIL_PASSWORD=your-smtp-password
EMAIL_FROM="Hooks & Knots" <noreply@yourdomain.com>
EMAIL_MOCK_MODE=false
```

---

## 4. Database Migration Steps in Production

1. Back up your production MySQL database before running migrations.
2. Run the non-destructive migration script:
   ```bash
   mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED <DB_NAME> < database/migrate_upi_manual.sql
   ```
   Or using Node after building backend:
   ```bash
   node backend/dist/migrate-upi.js
   ```
3. Verify `orders.stock_deducted`, `payments.upi_transaction_id`, `payments.screenshot_path`, `payment_audit_logs`, `payment_proof_files`, and `store_settings` exist.

---

## 5. Health Check & CORS Checklist

- **Health Check Endpoint:** Configure your backend platform health probe to `GET /api/health`.
  - Returns `200 OK` with `{ "success": true, "status": "ok", "database": "connected" }` when healthy.
  - Returns `503 Service Unavailable` if MySQL is unreachable.
- **CORS:** Set `CORS_ORIGIN` to the exact `https://` URLs of both your storefront and admin deployments (comma-separated, no trailing slashes).
- **Cookies across domains:** If storefront/admin and backend are on different domains, auth works via `Authorization: Bearer <token>` headers (already handled by `src/services/api.ts` and `admin/src/services/api.ts`), and `authController.ts` / `userAuthController.ts` set `sameSite: 'none'` + `secure: true` in production.

---

## 6. Free-Tier Limitations & Trade-Offs

- **Cold Starts:** Free web services (e.g., Render Free) spin down after ~15 minutes of inactivity, causing a 20–50 second delay on the first request after idle periods. An external free uptime ping on `/api/health` (if allowed by provider terms) or upgrading the backend tier mitigates this.
- **Database Storage & Connections:** Free MySQL tiers typically cap storage (500 MB–5 GB) and concurrent connections. Store max 5 MB proofs in `database` only for low/moderate volume, or switch `PAYMENT_PROOF_STORAGE_PROVIDER=cloudinary` (25 GB free) and periodically prune old rejected proofs if storage nears limits.
- **Email Daily Quotas:** Free SMTP tiers cap daily sends (e.g., 300/day on Brevo, ~500/day on Gmail). Always set real SMTP credentials in production; when SMTP fails, the API does **not** falsely report success and preserves the committed order/payment state.
- **Bandwidth & Build Minutes:** Static hosts (Vercel, Cloudflare Pages) include generous free bandwidth (100 GB+/month or unlimited on Cloudflare Pages) suitable for small-business storefront traffic.
