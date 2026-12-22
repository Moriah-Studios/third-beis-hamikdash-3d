# Optional User Accounts, Custom Tours & Cloudflare Email Setup

The Third Beis HaMikdash 3D remains **100% usable without an account**. Optional accounts unlock:

- **Custom Tours & Shiurim** (up to 24 stops, per-stop lighting, Read-Aloud autoplay, private or unlisted short share links `/?tour=<token>`)
- **Saved 3D Views & Torah Source Bookmarks / Notes**
- **Custom Shittah Presets**
- **Cross-device Learning Passport ("Sefer Masa'os") sync**
- **Self-service profile editing, JSON data export, email preferences / one-click unsubscribe, and account deletion**

---

## 1. Apply D1 Migration 0006

Local development:

```sh
npx wrangler d1 migrations apply mikdash-db --local
```

Production (run when deploying):

```sh
npx wrangler d1 migrations apply mikdash-db --remote
```

Preview database (when testing PR previews):

```sh
npx wrangler d1 migrations apply mikdash-db-preview --remote
```

Migration `migrations/0006_user_accounts.sql` adds:

- `users.marketing_emails_opt_in` & `users.email_consent_at`
- `auth_tokens` (email verification & password reset)
- `user_tours` (private/unlisted custom tours with rotatable `share_token`)
- `user_bookmarks` (saved 3D views & Torah source notes)
- `user_shittah_presets` (saved Shittah combinations)
- `user_state` (union-merged Learning Passport & non-device study preferences)

---

## 2. Configure Cloudflare Email Service

`wrangler.jsonc` declares the native `send_email` binding `EMAIL` (no external email SDK required) along with:

- `EMAIL_FROM`: `noreply@mikdash.app`
- `EMAIL_FROM_NAME`: `The Third Beis HaMikdash`

To enable sending to arbitrary user email addresses in production:

1. Ensure the account is on a **Workers Paid** plan.
2. Onboard and verify `mikdash.app` in Cloudflare Email Service (provisions SPF, DKIM, DMARC, and bounce MX):
   ```sh
   npx wrangler email sending enable mikdash.app
   ```
3. During local `wrangler dev`, `EMAIL` is intentionally omitted from `"remote": true` so local runs simulate email delivery safely without dispatching live emails.

---

## 3. Email Consent & Unsubscribe

- Email/password sign-up **requires** explicit agreement (`emailConsent: true`) to receive account and occasional project update emails.
- Google sign-up discloses the same agreement beneath the button and passes `email_consent=1` on sign-up. Returning Google logins **never** overwrite an existing user's opt-out preference.
- Users can opt out anytime inside **My Account → Email Preferences** (`PATCH /api/account/profile` with `{ marketingEmailsOptIn: false }`) or via the signed unsubscribe link (`/auth/unsubscribe?token=...`) included on every non-essential project update email sent by `sendProjectUpdateEmail()`. `GET` shows a page with one confirmation button and changes nothing, so that mail scanners that open links do not unsubscribe anyone. `POST` unsubscribes at once (RFC 8058 one-click).

---

## 4. Local Vite Development

- **Default (unconfigured):** `npm run dev` reports `{ authConfigured: false, emailConfigured: false }` and hides the Account button with zero console errors.
- **Signed-in local mock:** `REVIEW_DEV_EMAIL=dev@mikdash.app npm run dev` activates an in-memory mock for `/auth/*`, `/translate/api/*`, `/api/tours/*`, `/api/bookmarks/*`, `/api/shittah-presets/*`, and `/api/account/*`.
- **Signed-out local mock (test sign-up / consent checkbox / forgot password UI):** `ACCOUNT_DEV=1 npm run dev`.
