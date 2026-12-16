# CLAUDE.md

Instructions for Claude Code sessions in this repo.

## What this project is

**The Birthday Run** (thebirthdayrun.com): a web app that lists the free birthday rewards from the loyalty programs you belong to, counts down how long each lasts, and plans the run to pick them up. Built for the owner and their sisters first, open to anyone. v1 is free for everyone; v2 premium (granted by the owner's script, or paid through Stripe, which stays switched off) adds the map, Smart Grouping, more plan room and reminder emails. No deadline: complete and secure over fast (SPEC §1).

Created from the Template; its rules below all apply. App-specific rules:
- **Security first.** When security and convenience conflict, choose security and explain the trade-off to the owner.
- **$0 to run.** No Google Maps APIs or keys, no paid map/geocoding/routing services (NFR-4). Directions are Google Maps *links* only. Say so before adding anything that costs money.
- **Payments stay off** (`PAYMENTS_ENABLED`) until the owner decides; Stripe is test mode only (FR-38).
- **Premium is enforced on the server**; free users get no premium data or actions (NFR-2, metric 2).
- **All date logic goes through `src/lib/birthday/timing.ts`** (NFR-5).
- **Retailer data changes only through `data/retailers.csv` PRs** (D2); nothing user-written ever goes to GitHub (D16).
- **No `Co-authored-by` trailer on commits in this repo** (Vercel Hobby blocks co-authored commits).
- The legacy app (`~/Projects/The-Birthday-Run-Legacy`, archived) is reference only; never build from it or edit it.

## Environment
- Fedora 44 Linux. Never give Windows, PowerShell or Homebrew instructions.
- Local Supabase runs in containers (Podman: `DOCKER_HOST` set, DESIGN D23).
- The user has a CS degree. Explain decisions briefly.

## Stack
Next.js (App Router, strict TypeScript), Supabase (Postgres, Auth, RLS), Tailwind + shadcn/ui, Resend + React Email, Zod, Cloudflare Turnstile, Sentry, Vercel (+ Web Analytics only), Vitest, Playwright, GitHub Actions. Versions: `docs/template/DESIGN.md` D1.

Check current docs before using any library API. For Next.js, read `node_modules/next/dist/docs/` first. `middleware.ts` is now `src/proxy.ts`.

@AGENTS.md

## Project structure
Full tree: `docs/template/BUILD.md` §0.1 (D20). Most-used parts:
- `src/config/app.ts`: the one config file. `src/app/`: `(public)` and root are open; `(app)/` is signed-in (layout calls `requireUser()` and every page calls its own guard); `(auth)/`, `auth/` are sign-in flows.
- `src/server/**`: server-only (every file starts with `import "server-only"`, ESLint enforces it): `auth/guards.ts`, `actions/`, `supabase/{server,admin}.ts`, `security/`, `email/`, `data/{registry,export}.ts`.
- `src/lib/**`: isomorphic, no secrets: `validation/` (Zod), `messages.ts` (all user-facing text, from SPEC §3.4), `birthday/timing.ts`.
- Tests: `tests/unit`, `tests/rls` (local Supabase), `tests/e2e`. Migrations: `supabase/migrations` (forward-only).

## Commands
Node 24. `npm ci` to install; all scripts are in BUILD §0.1.
- `npm run dev` · `build` · `lint` · `typecheck` · `format:check` · `test` · `test:rls` · `test:e2e` (after `build`; needs local Supabase; `E2E_TARGET=deployed` runs against the deployed site)
- `npm run db:start|db:stop|db:reset|db:types`
- `npm run email:build` after editing `src/emails/` or the config; commit the output; restart local Supabase to send the new ones.
- `scripts/backup.sh` (encrypted backup, F-12) · `npm run check:env` · `check:bundle` (after `build`) · `check:supabase-env` (before `supabase config push`)

Before committing, run lint, typecheck, format:check, test and build.

## Security rules

These apply to every change.

### Data access
1. **Every table has RLS enabled, deny by default.** The migration that creates a table enables RLS and adds its policies in the same change.
2. **Every table with user data gets an RLS test:** user A can't read, change or delete user B's rows; signed-out users can't read them.
3. **Check who the user is on the server** in every server action, route handler and protected page, with `auth.getUser()` or `auth.getClaims()`, never `getSession()` alone. The proxy is **not** the security check. Here: `requireUser()` / `requireRecentSignIn()` in `src/server/auth/guards.ts`.
4. **Server actions and route handlers are public endpoints.** Each checks auth and validates input itself.

### Secrets
5. **The service-role key and every other secret are server-only**, in modules marked `import "server-only"`. Only safe values get `NEXT_PUBLIC_`.
6. Use the service-role client only when there is no other way, and never with user-controlled IDs without an ownership check.
7. `.env*` files except `.env.example` stay out of git. **Every new env var goes in `.env.example`** with a comment on what it is and whether it is public.
8. **`.env.example` never contains real values** (keys, real project URLs, emails, IDs): only a placeholder (`RESEND_API_KEY=`, `<your-...>`, or a local default like `http://127.0.0.1:54321`). Real values were copied in once. **Never create or update it by copying `.env.local`**; write each line by hand. `scripts/check-env-example.sh` enforces this in the pre-commit hook and CI. If a real value is ever committed, tell the user at once: the key must be rotated.

### Input and output
9. **Validate every input on the server with Zod:** forms, route params, search params, webhooks.
10. **Never render user content as HTML** (`dangerouslySetInnerHTML`) unless sanitized.
11. **Check redirect targets** (`next`, `redirectTo`, `returnUrl`): same-site paths only.
12. **No raw errors to users.** Log details on the server; show a plain message.

### Abuse protection
13. **Rate limit** sign-in, sign-up, password reset, magic links and every public form.
14. **Turnstile** on every auth form and public form. Auth forms use Supabase's built-in CAPTCHA; other forms call `verifyTurnstile()` on the server.
15. Sign-in errors never reveal whether an email has an account.

### Headers, cookies and browser
16. Keep the security headers (CSP, HSTS, frame-ancestors, Referrer-Policy, Permissions-Policy). Don't loosen the CSP without a stated reason; prefer nonces over `unsafe-inline`.
17. **Session cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, set explicitly** in the server Supabase client (`@supabase/ssr` defaults are not HttpOnly). There is no browser Supabase client; adding one is a security decision (`docs/decisions/`). No tokens in `localStorage`.

### Files
18. Uploads: Supabase Storage with RLS on the bucket; check type and size on the server.

### Personal data
19. **Collect only what's needed.** Any new table with user data is covered by "download my data" and "delete my account", with tests, in the same change.

### Monitoring, backups and rollback
20. **Sentry events are scrubbed** of personal data and secrets (no emails, tokens, request bodies or cookies).
21. **Backups are the app's job** (Supabase Free has none). Keep the backup script working and restore steps tested. New storage gets added to the backup.
22. **Migrations only move forward.** Never edit one that has run anywhere. A Vercel rollback must never need a database rollback.

### Dependencies
23. **Add packages sparingly** and say why. Keep `npm audit`, Dependabot and gitleaks passing.

## Adding a feature (checklist)
Every change that adds a table, form or endpoint includes:
- [ ] Migration with RLS and policies, including the restrictive MFA policy (`private.mfa_satisfied()`) on user-data tables
- [ ] User-data tables in `public`, with an `ON DELETE CASCADE` path to `auth.users`, listed in `USER_DATA_TABLES` in `src/server/data/registry.ts` (others in `NON_USER_DATA_TABLES`)
- [ ] RLS tests (other user, signed out)
- [ ] Zod schema used on the server, and a server-side auth check
- [ ] Rate limit, if public or it sends email
- [ ] Data export and account deletion coverage, if it stores user data
- [ ] New env vars in `.env.example`, placeholders only
- [ ] Unit tests, plus an e2e test for any new user flow

## Planning docs
- **`docs/OVERVIEW.md`: read first, every session.** Then only the sections `ROADMAP.md` lists for the current phase.
- `docs/SPEC.md` (FR-/NFR-, screens S-1xx, all user-facing text M-1xx) · `docs/DESIGN.md` (D1–D17, security T-1xx) · `docs/BUILD.md` (F-1–F-14, CI) · `ROADMAP.md` · `docs/LAUNCH-CHECKLIST.md` (this app's; `docs/LAUNCH_CHECKLIST.md` is the Template's) · `docs/decisions/`.
- `docs/template/` holds the foundations (auth, guards, emails, backups), cited as "Template D21", "Template F-11".
- **Every fact lives in one place.** Edit its home only; elsewhere refer to it by ID. After changing docs, rebuild the affected lines of `docs/OVERVIEW.md`.
- Approved decisions (DESIGN §1 and §3, SPEC §1) aren't reopened without asking. Never build from `docs/archive/`.

## How to work
- **One roadmap phase at a time**; say which FR/NFR IDs a change covers. If code must differ from the docs, update the doc in the same change.
- **Deadline check:** at session start, if `ROADMAP.md`'s flag point is passed, say so plainly (hours left, hours a week, move the date or cut?). The user decides; never cut scope or move the date alone.
- **Show a short plan before big changes** and wait for OK. Work in small steps; commit after each working one.
- **Branches:** `feature/<short-name>` or `phase-N-<name>`, never commit to `main`. Reference the issue (`Closes #12`).
- **PR flow:** run `pre-commit-review` and commit; run `pre-push-review` and push the branch; open the PR with `gh pr create` without asking. The description covers what and why, FR/NFR IDs, the issue, how it was tested, and what to look at closely (migrations, auth, RLS, security settings first). Pushing to `main` needs an OK. **Claude never merges**; the user reviews and merges on GitHub.
- **Hooks:** the pre-commit and pre-push hooks block unreviewed work. Both reviews use `.claude/security-checklist.md` and `.claude/quality-checklist.md`. Never use `--no-verify` unless the user says to.
- **Decision log:** a change against an approved decision, or a surprising choice, gets a file in `docs/decisions/` in the same change.
- **Ask before** creating or changing GitHub repos, making anything public, deploying, changing Supabase auth settings, or loosening any security setting. The user creates accounts and API keys; say exactly what is needed and where.
- **Not done until tested.** Report what was tested and how; say what failed or was skipped.
- Keep `README.md` accurate. Keep a running note of real hours spent.
- Security fixes that apply to every app go back to the Template repo.
