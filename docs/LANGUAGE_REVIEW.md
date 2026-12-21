# Translation Review Portal Setup & Operations

The **Language Review Workbench** (`/translate`) lets authorized translators browse translatable strings across English (`en`), Hebrew (`he`), Yiddish (`yi`, contemporary Chabad/Lubavitch dialect, Kehot orthography), French (`fr`), Russian (`ru`), and Spanish (`es`), validate edits live against repository standards, and submit suggestions. Signed-in reviewers can also highlight text directly inside the main 3D app to submit translation suggestions without leaving their view. Every suggestion stays **pending** until approved by a designated approver.

Authentication supports **native email-and-password accounts** (PBKDF2-SHA256 at 100,000 iterations with random salt + HMAC-SHA256 signed `HttpOnly` session cookie) backed by Cloudflare D1 (`migrations/0001_initial.sql`, `migrations/0002_password_auth.sql`), plus **optional Google OIDC** that activates automatically whenever Google credentials are set. Both `/auth/*`, `/translate`, and `/translate/api/*` are enforced server-side via `assets.run_worker_first`.

---

## 1. Quick Setup (Email & Password Login — No Google Cloud Required)

The D1 database `mikdash-db` is already configured in `wrangler.jsonc`. On a new environment, create and migrate it:

```sh
npx wrangler d1 create mikdash-db
# Paste database_id into wrangler.jsonc under d1_databases[0]
npx wrangler d1 migrations apply mikdash-db --remote
```

Cloudflare Worker Previews (`wrangler preview` on pull requests) use a separate isolated D1 database (`mikdash-db-preview`) configured under `previews.d1_databases` in `wrangler.jsonc`, so preview deployments never read or write production `mikdash-db`.

Set the three required Worker secrets:

```sh
# Strong random signing secret (>= 32 characters)
openssl rand -base64 48 | npx wrangler secret put SESSION_SECRET

# Comma-separated approver email(s) (automatically granted all 6 languages)
npx wrangler secret put REVIEW_ADMIN_EMAILS

# Bootstrap password for approver email(s) (at least 10 characters, or a pbkdf2_sha256$ hash)
npx wrangler secret put REVIEW_ADMIN_PASSWORD
```

Optional automated Pull Requests on approval (fine-grained token with `actions: write` on the main repo):

```sh
npx wrangler secret put REVIEW_PR_TOKEN
```

When `REVIEW_PR_TOKEN` is set, approving a batch dispatches `.github/workflows/apply-translations.yml`, which applies approved changes, runs `npm run typecheck && npm test`, and opens a PR for review.

---

## 2. Assign Reviewers to Individual Languages

You manage reviewers in **one place** — no external dashboard needed:

1. Open `https://mikdash.app/translate` and sign in with your approver email and `REVIEW_ADMIN_PASSWORD`.
2. Switch to the **Reviewers** tab, enter the reviewer's email, toggle the language(s) they may review, optionally enter an initial/reset password (at least 10 characters), and click **Save reviewer**.
   - Reviewers given an initial or reset password (as well as bootstrap admin logins using `REVIEW_ADMIN_PASSWORD`) are **required to change their password on first sign-in** before reviewing or submitting suggestions (`403 password_change_required` is enforced server-side on all other `/translate/api/*` routes until updated).
   - If you leave the password blank, the reviewer can click **Create account** at `/translate` and register their own password using that exact email.
   - Emails listed in `REVIEW_ADMIN_EMAILS` are blocked from public self-registration.
3. Assignments are saved atomically in D1 (`reviewer_languages`) and recorded in `review_audit_log` (passwords are never logged). Changes take effect immediately.
4. Optional fallback/bootstrap: `REVIEW_LANG_ASSIGNMENTS` accepts JSON (`{"alice@example.org":["fr","es"]}`), language-keyed (`fr:alice@example.org;he:david@example.org`), or email-keyed (`alice@example.org=fr,es`).

Unassigned accounts can sign in cleanly, see "No languages assigned yet", and receive `403 language_not_allowed` from `/translate/api/suggestions`.

Signed-in users can change their password or sign out of all devices from the **Change password** button in the header (backed by `POST /auth/password` and `POST /auth/logout` with `{ allSessions: true }`).

### Security Hardening (OWASP / NIST SP 800-63B)
- **Password hashing & normalization:** `PBKDF2-SHA256` at `100,000` iterations with random 16-byte salt, Unicode `NFKC` normalization, constant-time comparison, and dummy-hash timing equalization on unknown emails / bootstrap admin checks.
- **Password policy:** 10–128 characters, rejecting whitespace-only strings, repeated low-entropy strings, passwords containing the user's email/local-part, and common breached/project passwords.
- **Global brute-force protection (`migrations/0003_auth_security.sql`):** Edge IP rate limits plus D1-backed per-account lockout (`auth_login_attempts`, 10 failed attempts → 15-minute lockout with `Retry-After`).
- **Session revocation:** `users.session_version` (`sv` claim in the signed `HttpOnly` cookie) invalidates all other devices immediately on password change, admin password reset, or **Sign out all devices**.
- **Anti-enumeration, CSRF & CSP:** Reserved admin emails and existing emails return an identical `409 account_unavailable` on self-registration; mutating routes reject `Sec-Fetch-Site: cross-site`; the sign-in gate uses a per-request nonce `Content-Security-Policy`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy: same-origin`.

---

## 3. Optional: Add Google OIDC Sign-In

Whenever both Google secrets are configured, the `/translate` sign-in card automatically adds a **Sign in with Google** button alongside the email/password form, and verified Google emails link cleanly to existing accounts in `users` without losing passwords.

1. Open **Google Cloud Console → APIs & Services → Credentials → Create Credentials → OAuth client ID** (Web application).
2. Add Authorized redirect URIs:
   - Production: `https://mikdash.app/auth/google/callback`
   - Local Wrangler dev: `http://127.0.0.1:8787/auth/google/callback`
3. Set the secrets:
   ```sh
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```

---

## 4. Reusable Foundation for Future Site Accounts

All auth endpoints (`/auth/register`, `/auth/login`, `/auth/password`, `/auth/google/login`, `/auth/google/callback`, `/auth/logout`, `/auth/me`) and `resolveRequestIdentity()` inside `worker/index.ts` are site-wide and provider-agnostic. `GET /auth/me` returns `{ ok, signedIn, user, authProvider, authConfigured, providers: { password, google } }`. Future features (bookmarks, saved views, study progress) can reference `users.id` directly.

---

## 5. Local Development

Create a local `.dev.vars` file (never committed):

```sh
REVIEW_DEV_EMAIL=owner@localhost
REVIEW_DEV_ADMIN=1          # set to 0 to test as a regular reviewer
REVIEW_DEV_LANGS=fr,he      # optional comma-separated languages when REVIEW_DEV_ADMIN=0
```

These dev variables are honored **only** when the request hostname is `localhost` or `127.0.0.1` and neither password auth nor Google OIDC is configured.

- **Vite dev server with in-memory API:**
  ```sh
  REVIEW_DEV_EMAIL=owner@localhost REVIEW_DEV_ADMIN=1 npm run dev
  ```
  Open `http://127.0.0.1:5173/translate`.
- **Full Worker preview with local Wrangler D1:**
  ```sh
  npx wrangler d1 migrations apply mikdash-db --local
  npm run build && npx wrangler dev
  ```

---

## 6. Applying Approved Suggestions Manually

When `REVIEW_PR_TOKEN` is unset (or for manual review), click **Export approved JSON** on the **Submitted** tab and run:

```sh
# Safe dry-run preview
node scripts/apply-translation-suggestions.mjs --file mikdash-translation-suggestions-approved.json --approved-only

# Write validated Yiddish, French, Russian, and Spanish changes
node scripts/apply-translation-suggestions.mjs --file mikdash-translation-suggestions-approved.json --approved-only --write
```

English, Hebrew, POIs, film chapters, and Torah sources are reported with their exact source file paths for manual review.
