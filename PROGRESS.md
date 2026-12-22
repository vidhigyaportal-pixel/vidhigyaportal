# Vidhigya Portal — Progress Tracker

> **Every AI agent or developer: read this file and `CONTEXT.md` before starting work,
> and update this file before you finish.** CONTEXT.md explains *how the system works*;
> this file tracks *what is done, what is left, and what to do next*.

## How to update this file

1. When a task changes the status of anything below, edit its row (status + note).
2. Add one line to the **Change log** at the bottom: date (YYYY-MM-DD), what changed, commit if known.
3. Refresh **Health check** numbers if you ran the commands.
4. If you finish the item in **Next step**, replace it with the next item from the **Roadmap**.
5. Don't mark anything ✅ that you haven't verified (build, test, or seen running). Write *how* it was verified.
6. Facts about Vidhigya (people, results, fees, centres) come only from the brochure knowledge base
   (`../vidhigya-lp/knowledge/Vidhigya_Brochures_Agent_Knowledge_Prompt.md`). Never invent them; record unknowns under **Decisions needed**.

**Status key:** ✅ done & verified · 🟡 partly done · 🔴 not started · ⛔ blocked (needs the owner) · ♻️ inherited (built in the forked portal, works, but still has JEE/NEET content or isn't re-verified for Vidhigya)

---

## Snapshot — 2026-12-22 (commit `b46b222` + uncommitted exam-taxonomy & security work; DB + edge functions deployed)

**Overall:** the *platform* (roles, centres, courses, tests/CBT, store, payments, CMS) is largely built,
inherited from a JEE/NEET coaching portal. The **rebrand and exam taxonomy are done in code and deployed to the
live database and edge functions** (frontend not yet deployed), and the **public marketing copy is still JEE/NEET** —
that conversion is the main remaining work.

| Area | Rough completion |
|---|---|
| Platform features (inherited) | ~85% — built, needs Vidhigya content and end-to-end re-testing |
| Brand / rebrand (code) | ~95% — done; artwork & legal entity name missing |
| Rebrand (live DB + edge functions) | ✅ deployed 2026-12-22 (verified by live queries + `functions list`: 34 ACTIVE); frontend not deployed |
| Exam taxonomy (streams, exams, subjects, classes, batch codes, marking) | ✅ in code and live DB (14 exams active, CLAT defaults) — not tested end-to-end in a browser |
| Vidhigya academic content (public copy: CLAT / AILET / CLAT PG / IPMAT / CUET) | ~40% — 239 JEE/NEET/IIT mentions left in 39 files, all Phase 3 marketing copy |
| Dependency security | ✅ 0 npm audit vulnerabilities |

### Health check (re-run and update)

| Check | Command | Last result (2026-12-22) |
|---|---|---|
| Install | `npm install` | ✅ clean, no warnings |
| Security | `npm audit` | ✅ 0 vulnerabilities |
| Build | `npm run build` | ✅ passes |
| Type check | `npx tsc -p tsconfig.app.json --noEmit` | 🟡 26 errors, all pre-existing code issues (Zod v4 `.errors`, missing jest-dom typings, loose casts); `types.ts` regenerated from live 2026-12-22 |
| Tests | `npm test` | 🟡 111/112 — `useBoostContent.test.ts` expects 4 timeline items, code has 3 (pre-existing) |
| Dev server | `npm run dev` → http://localhost:8080 | ✅ runs; pages render with no console errors (checked in Edge) |
| Brand leftovers in repo | `grep -rIil bansal --exclude-dir=node_modules --exclude-dir=.git .` | ✅ none |
| JEE/NEET content left | `grep -rIoiE "\b(JEE\|NEET\|IIT\|AIIMS)\b" src \| wc -l` | 🟡 239 mentions in 39 files (was 465 / 66) — Phase 3 copy |

---

## Next step

**Step 1 (owner): deploy the frontend** — DB migrations, edge functions and types are live and the code is on `main`
(2026-12-22). Payment gateway and SMS are deferred by the owner — see **Pending deployment**.

**Step 2 (code, next module): Phase 3 content conversion** — public pages still carry JEE/NEET marketing copy
(`CoursesPage`, `LandingPage`, `CourseDetailPage`, `CenterDetailPage`, `TestSeriesCatalogPage` filter chips, etc.).
The taxonomy they should use now exists: `src/lib/constants.ts` (streams, subjects, classes, batch codes) and
`src/lib/examPattern.ts` (14 exams with brochure patterns). Facts only from the brochure knowledge base.

**Also urgent (owner): purge `src/data/cbtRoster.json` from git history** — see Known issues.

---

## Module status

| # | Module | Status | Notes / main files |
|---|---|---|---|
| 1 | Auth (password, phone OTP, email verify, forced password change, single-device login) | ♻️ | `AuthContext`, `LoginPage`, `SignupPage`, OTP edge functions. Signup asks for a Vidhigya stream + class (verified by tsc/tests, not end-to-end). The fake-OTP `mobile-otp-mock` function was deleted. |
| 2 | Roles & permissions (super_admin / admin / center_admin / student, custom roles) | ♻️ | Works as designed in CONTEXT.md; `has_permission()` RLS. Not re-tested end to end. |
| 3 | Admin portal shell & dashboard | ♻️ | `AdminLayout`, `AdminDashboard` (58 admin pages). |
| 4 | Franchise centres (HQ + centres, staff, suspension, roll numbers, centre CMS) | ♻️ | HQ is chosen by `centres.is_hq` — live DB still has the old HQ centre row until migrated/edited. Static centre list now = Vidhigya's 8 centres (`src/data/centres.ts`). |
| 5 | Students & batches (many-to-many, bulk import, CBT setup) | 🟡 | PAN-India codes now `CLAT-XI`…`CLATPG-PG`, `IPM-*`, `CUET-*`, `JUD-PG` (unique per code). Batch rows must be created by an admin once courses exist. `bulk-import` maps stream+class → code, pages through all rows, rejects ambiguous codes. `cbt-bulk-setup` deleted (unused, phone-as-password). |
| 6 | Courses & LMS (chapters, lectures, quizzes, study material, progress) | ♻️ | Course catalogue/copy is JEE/NEET (`CoursesPage` has most mentions). |
| 7 | Tests, question bank, CBT kiosk, docx/CSV import | 🟡 | Exam pattern picker prefills marks/duration/sections (remaps draft questions on change); subjects follow the stream; DOCX parser understands section headers and CLAT passages; negative marks always ≤ 0; question HTML sanitised (DOMPurify). Kiosk login hardened (generic errors, exact roll match); kiosk tabs flagged via `src/lib/cbtKiosk.ts`. Unit-tested; not tested end to end. |
| 8 | Test series & registrations | ♻️ | Series names were rebranded in the migration; content still JEE/NEET. |
| 9 | Results, analytics, leaderboards, PDF reports, combined ranks | 🟡 | Subjects ordered by the exam's sections (`src/lib/tests/subjectOrder.ts`); partial marking now proportional (DB); result SMS field ≤ 30 chars. |
| 10 | E-store, books, module packs, checkout, coupons (Cashfree) | ♻️ | Inherited books removed from seed. Cashfree keys/merchant must be Vidhigya's — verify. |
| 11 | BOOST scholarship test (page, registration, payment) | 🟡 | Rebranded text; still a JEE/NEET-style scholarship test. Decide whether Vidhigya wants it at all. |
| 12 | Live classes (Jitsi) | ♻️ | Room prefix now `vidhigya-`. |
| 13 | Notifications: SMS (PRP SMS), email (transactional templates), in-app | ⛔ | SMS won't deliver until Vidhigya registers its own DLT templates and sender ID (`PRPSMS_SENDER_DEFAULT` is still the old mask). |
| 14 | CMS: landing page, banners, stats, testimonials, leadership, gallery, blogs, site pages (legal) | 🟡 | Code rebranded; live DB content cleaned by the pending migration; legal pages need Vidhigya's legal entity name. |
| 15 | Public website pages (home, about, courses, centres, contact, careers, achievements, alumni…) | 🟡 | Brand/identity fixed (About shows founders, contact = Indore HO). Body copy and sections still JEE/NEET. |
| 16 | Enquiries & lead intake (website forms + `vidhigya-lp` Landing Page Studio) | ✅ | `enquiries` table with `landing_page` / `campaign` sources and UTM columns (migrations `20261212*`, `20261216*`). |
| 17 | Brand & theme (palette, logo, favicon, `Vidhigya*` components) | ✅ | Verified visually in Edge. Real photos/artwork still needed (see Roadmap). |
| 18 | Icons → `react-icons` (Lucide set) | ✅ | 224 files migrated; CMS icon names via `src/lib/iconByName.ts` (curated list). |
| 19 | Dependency security & tooling | ✅ | 0 vulnerabilities; React Router v7, Tiptap 3.35, jsdom 31, `@vitejs/plugin-react`. |
| 20 | CI/CD (GitHub Actions → S3 + CloudFront on branch `local-work`) | ♻️ | `.github/workflows/deploy.yml`; uses `npm ci`. Not run since the upgrades. |

---

## Pending deployment (owner) ⛔

Live Supabase project: `ukorxpsbwnygfnuacoql` (production). The Supabase CLI is linked (`npx.cmd -y supabase@latest …`;
hosted writes need `--yes`); the Supabase MCP account cannot see this project. Docker is not installed, so
`supabase db dump` does not work here — the pre-deploy backup was a JSON export of affected tables, all public
function definitions, columns and indexes (kept outside the repo).

- [x] Backup, then apply migrations in order (`supabase db push`) — **done 2026-12-22**; verified by live queries
  (last migration `20261222120000`, 14 active Vidhigya exams + boost, `tests.exam_pattern` default `clat`, 3 new
  indexes, anon cannot execute `cbt_verify_password`, 3 founders present). The first push failed and rolled back
  (rebrand migration read `orders.item_type`; fixed to `order_items`).
  1. `20261222100000_rebrand_vidhigya.sql` — renames `is_offline_student`, dependent functions/policies, rebrands content, synthetic emails.
  2. `20261222110000_vidhigya_exam_taxonomy.sql` — `exams.stream`; JEE/NEET exams deactivated (not deleted, BOOST untouched); 14 Vidhigya exams; CLAT defaults (+1/−0.25, 120 min); `subtopic_quiz_questions.negative_marks` numeric(5,2).
  3. `20261222120000_security_hardening.sql` — unique PAN-India codes; proportional partial marking + 1/0 NULL fallbacks in `score_test_attempt`/`get_test_result_bundle`; drops 2 unused +4/−1 helpers; marks sign CHECKs; `cbt_verify_password` service-role only; `get_profile_lock_fields` authorises caller; EXECUTE revoked on trigger functions and `cbt_live_tests_for_batch` (anon); `search_path` on nta_* functions; 6 duplicate indexes dropped; question-bank filter + `upper(roll_number)` indexes.
  All three were tested on PGlite fixtures (idempotent, run twice) and are now applied to live.
- [x] Deploy edge functions — **done 2026-12-22**: 34 deployed by name with `--use-api`, all ACTIVE.
      **Deleted from the repo 2026-12-22, never deployed:** `seed-super-admin` and `seed-staff-user` (no auth check,
      hardcoded passwords → anyone could create a super admin), `migrate-helper` (returned the DB URL and service-role
      key to a caller holding an access key hardcoded in git), `export-all-data` (full data dump). Their hardcoded
      passwords/key remain in git history — treat them as leaked; never reuse them.
- [ ] ⏸ **Deferred by the owner (2026-12-22): payment gateway + SMS integration.** Function secrets are unset (only
      Supabase built-ins). Later: `PRPSMS_UNAME`, `PRPSMS_PASS`, `PRPSMS_SENDER` (SMS/OTP) and `CASHFREE_APP_ID`,
      `CASHFREE_SECRET_KEY`, `CASHFREE_ENV` (payments). Until then phone-OTP login, result SMS and payments fail.
- [x] Regenerate `src/integrations/supabase/types.ts` — done 2026-12-22; tsc 33 → 26 errors (rest are code issues).
- [ ] ⏸ (deferred with SMS) Register Vidhigya SMS DLT templates (all 19 in `supabase/functions/_shared/prpsms.ts` + OTP text in
      `prpsms-send-otp`) and a Vidhigya sender ID (`PRPSMS_SENDER_DEFAULT` is still the old mask).
- [ ] Deploy the frontend (it expects the new DB).

After deploying: create courses + PAN-India batches; review live content in the admin panel.

---

## Roadmap (remaining work, in order)

**Phase 1 — Deploy & stabilise** (owner + agent)
- [ ] Pending deployment above
- [ ] Regenerate Supabase types and fix the 33 `tsc` errors
- [ ] Fix or update `useBoostContent.test.ts` (timeline length)
- [ ] Remove stale `bun.lock` / `bun.lockb` (npm is the package manager; they still list removed packages)
- [ ] Set `PRIMARY_DOMAIN` in `src/lib/brand.ts` if the portal runs on a subdomain (currently `https://www.vidhigya.com`)

**Phase 2 — Exam taxonomy** ✅ code done, ⛔ not deployed
- [x] Define Vidhigya verticals, exams, subjects/sections, class levels, marking schemes in `src/lib/constants.ts` + `examPattern.ts` (2026-12-22)
- [x] New PAN-India batch codes per vertical (migration + `bulk-import` code map) (2026-12-22)
- [x] Update signup / profile target-exam options, question-bank filters, test creation, DOCX/CSV import, result subject breakdowns (2026-12-22)
- [x] Existing JEE/NEET data: live DB has none; JEE/NEET `exams` rows are deactivated, not deleted
- [ ] End-to-end test of the taxonomy on a deployed environment (create test per exam, import DOCX, attempt, result, SMS text)

**Phase 3 — Content conversion** 🔴
- [ ] Landing page (`LandingPage.tsx`): streams, pillars, programmes → CLAT/AILET/CLAT PG/IPMAT/CUET (brochure §3)
- [ ] Courses page & course detail fallback data → Aspire, Vision+, Target, Vision, Rapid (brochure §3.1); no fees (unknown)
- [ ] Achievements / alumni / toppers → brochure §5 results (present as "Vidhigya reports…")
- [ ] Test series catalogue, tests landing, live classes landing, e-store, admissions, association, career copy
- [ ] Centre detail page copy; BOOST (keep, rework, or remove — owner decision)
- [ ] Legal pages (privacy, terms, refund, disclaimer) with Vidhigya's legal entity

**Phase 4 — Assets** 🔴
- [ ] Founder photos, centre photos, course thumbnails, landing banners, BOOST logo (inherited branded artwork was deleted; generic illustrations remain)

**Phase 5 — QA & launch** 🔴
- [ ] End-to-end test each role: student signup → course → test → result; centre admin; super admin; CBT kiosk; checkout (Cashfree sandbox)
- [ ] Verify Cashfree, SMS, email credentials are Vidhigya's
- [ ] Run CI deploy workflow; check sitemap and SEO tags

---

## Decisions needed from the owner

- ✅ **Taxonomy — confirmed by the owner 2026-12-22** (kept here for reference):
  - Streams: Law UG, Law PG, Management, CUET, Judiciary. Judiciary subjects: General Knowledge, English, Law.
  - Class levels: Class 11, Class 12, Class 12 Passed, Graduate / LL.B. Final Year, LL.B. Graduate, Working Professional. Batch class codes XI / XII / XIII (= 12th passed) / PG.
  - CLAT section counts derived from brochure weightage (24/30/30/24/12 of 120). IPMAT Indore uses the summary table (90 Qs; conflict #8). CUET counts left blank (conflict #6). AILET PG / CUET PG marks left blank.
  - Global marking default is CLAT (+1/−0.25, 120 min). Bank questions default to it.
  - `profiles.target_exam` stores the stream; courses/books/test series store the exam name.
  - 9039799000 is on WhatsApp (owner confirmed 2026-12-22); enquiry thank-you uses `wa.me/919039799000`.
- **BOOST scholarship test:** keep for Vidhigya, rename, or remove?
- **Legal entity name** for legal pages and receipts.
- **Portal domain** (www.vidhigya.com vs a subdomain).
- **Head office** — brochures disagree (Indore vs Bhopal "Vidhigya House", conflict #2); code currently uses Indore.

---

## Known issues

- **Critical (owner): real student PII in git history.** `src/data/cbtRoster.json` (84 students of the previous
  institute: names, phones, dates of birth — minors) was deleted from the working tree but is in commit `7a7e05a` on
  GitHub. Needs a history rewrite (`git filter-repo --path src/data/cbtRoster.json --invert-paths`), force-push, and
  GitHub support to purge caches/forks; treat as a data-protection incident.
- Security backlog (pre-existing, from the 2026-12-22 review): `cbt-login` has no rate limiting; edge functions
  `bulk-import` authorise by role only (not `has_permission()` custom roles); ~250 `auth_rls_initplan` and ~240
  `multiple_permissive_policies` advisor warnings (performance); SMS sending is sequential per student; DOCX parsing runs
  on the main thread; `profiles_roll_number_upper_idx` isn't unique (rolls differing only by case would collide).
- `AdminNotificationsPage` is a static mock with fake "sent" rows.
- Kiosk flag (`src/lib/cbtKiosk.ts`) is client-side UX only (skips single-device check); grants no access.

- 33 TypeScript errors (stale generated types; pre-existing). Vite doesn't block on them.
- 1 failing unit test (`useBoostContent.test.ts`, pre-existing).
- Main JS chunk ~890 KB (build warns about >500 KB chunks) — consider more route-level code splitting later.
- `lovable-tagger` dev plugin is still installed; remove if the project no longer uses Lovable.

---

## Change log

- 2026-12-22 — Rebrand: removed all traces of the previous institute from code, assets, migrations, edge functions;
  Vidhigya palette/logo/favicon; About & leadership from brochure facts; Vidhigya centres/contacts; new migration
  `20261222100000_rebrand_vidhigya.sql` (not deployed); lucide-react → react-icons; CONTEXT.md and README rewritten.
- 2026-12-22 — Security & tooling: npm audit 35 → 0 (React Router v7, Tiptap 3.35, Mammoth, PapaParse, jsdom 31);
  removed unused `react-katex`; `@vitejs/plugin-react`; `import.meta.dirname` in Vite configs; install scripts denied
  for `core-js`, `esbuild`. Committed as `b46b222`.
- 2026-12-22 — Added `PROGRESS.md` (this file), `AGENTS.md` (rules for AI agents) and `CLAUDE.md` (points to AGENTS.md);
  README and CONTEXT.md now link here.
- 2026-12-22 — **Exam taxonomy (Phase 2)**, built by 3 parallel agents against a shared contract (`constants.ts`,
  `examPattern.ts`), then a security & scalability review and fixes, then a re-review (all findings fixed).
  New migrations `20261222110000_vidhigya_exam_taxonomy.sql`, `20261222120000_security_hardening.sql` (not deployed);
  edge functions: bulk-import, cbt-login, result SMS; deleted `mobile-otp-mock`, `cbt-bulk-setup`, `src/data/cbtRoster.json`;
  `dompurify` sanitising for DB HTML; KaTeX trust restricted. Verified: tsc 33 (baseline), tests 111/112, build ✅,
  npm audit 0, PGlite migration tests pass twice. Not verified end to end in a browser against a deployed DB.

- 2026-12-22 — **Deployed to live Supabase**: backup (JSON export), then the 3 migrations via `supabase db push` (fixed `orders.item_type` → `order_items` in the rebrand migration after a rolled-back first attempt); 34 edge functions (not `seed-super-admin`, `seed-staff-user`, `migrate-helper`, `export-all-data` — unsafe); regenerated `types.ts`. Owner confirmed taxonomy defaults and WhatsApp number. Verified: live queries, 34 functions ACTIVE, tsc 26, tests 111/112, build ✅. Function secrets (SMS, Cashfree) not yet set; frontend not deployed.
- 2026-12-22 — Deleted the unsafe edge functions `seed-super-admin`, `seed-staff-user`, `migrate-helper`, `export-all-data` (and the config entry); payment gateway + SMS integration deferred by the owner. Committed to `main`.
