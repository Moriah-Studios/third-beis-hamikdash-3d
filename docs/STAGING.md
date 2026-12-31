# Staging Environment (`staging.mikdash.app`)

All candidate releases are verified and pushed to the **`staging`** branch first so they can be reviewed live before being promoted to **`main`** (`https://mikdash.app`).

## Isolation & Safeguards

The `env.staging` block in `wrangler.jsonc` deploys a dedicated Cloudflare Worker (`third-beis-hamikdash-3d-staging`) completely isolated from production:

| Resource | Production (`main`) | Staging (`staging`) |
|---|---|---|
| Worker name | `third-beis-hamikdash-3d` | `third-beis-hamikdash-3d-staging` |
| Domain | `https://mikdash.app` | `https://staging.mikdash.app` |
| D1 Database | `mikdash-db` | `mikdash-db-preview` (isolated) |
| Analytics Engine | `mikdash_analytics` | `mikdash_analytics_preview` (isolated) |
| Private feedback repository (`PRIVATE_GITHUB_REPO`) | Contact details of senders | Not set, and never read or written, also on `*.workers.dev` |
| Search indexing | Allowed (`public/robots.txt`) | Blocked (`Disallow: /` + `X-Robots-Tag: noindex, nofollow`) |

## One-Time Cloudflare Dashboard Setup (2 Minutes)

### Option A — Dedicated `staging.mikdash.app` Worker (Recommended)
1. In **Cloudflare Dashboard → Compute (Workers) → Workers & Pages → Create → Import a repository**, select `Moriah-Studios/third-beis-hamikdash-3d`.
2. Set:
   - **Project / Worker name:** `third-beis-hamikdash-3d-staging`
   - **Production branch:** `staging`
   - **Build command:** `npm ci && npm run build`
   - **Deploy command:** `npx wrangler deploy --env staging`
3. Deploy once — Cloudflare automatically binds the Custom Domain `staging.mikdash.app` from `wrangler.jsonc` (`env.staging.routes`) with DNS and SSL.
4. *(Optional, only if testing sign-in / feedback / admin on staging)*:
   - Run preview DB migrations:
     ```bash
     npx wrangler d1 migrations apply mikdash-db-preview --remote
     ```
   - Add staging secrets under **Settings → Variables and Secrets** (`SESSION_SECRET`, `REVIEW_ADMIN_EMAILS`, `REVIEW_ADMIN_PASSWORD`, etc. — use distinct staging credentials, never production secrets).
   - If testing Google Sign-In on staging, add `https://staging.mikdash.app/auth/google/callback` to your Google OAuth Authorized Redirect URIs.

### Option B — Zero-Setup Cloudflare Workers Preview URL
If your existing `third-beis-hamikdash-3d` Worker already has **Builds for non-production branches** enabled in Cloudflare Workers Builds, every push to `origin/staging` automatically deploys a live preview URL backed by `wrangler.jsonc`'s `"previews"` block (`mikdash-db-preview` + `mikdash_analytics_preview`) with `noindex, nofollow` enabled automatically for `*.workers.dev`.

## Release & Promotion Flow

1. **Stage:** Merge reviewed work onto `staging` and push `origin/staging`.
2. **Review:** Inspect changes live at `https://staging.mikdash.app` (desktop, mobile, WebGPU, all eras).
3. **Promote to Production:** Once approved, fast-forward `main` to `staging` and push `origin/main` to deploy to `https://mikdash.app`.
