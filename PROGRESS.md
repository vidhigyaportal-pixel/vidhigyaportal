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

## Snapshot — 2026-12-31 (database migrations and edge functions live; frontend on Vercel, built from `main`)

**Overall:** the platform (roles, centres, courses, tests/CBT, store, payments, CMS) is largely built. The rebrand,
exam taxonomy, public copy, gallery and Saakshi SMS are done. What's left depends mostly on client material
(fees, centre details, legal pages, SMS DLT), then end-to-end QA.

| Area | Rough completion |
|---|---|
| Platform features (inherited) | ~85% — built, needs Vidhigya content and end-to-end re-testing |
| Brand / rebrand (code) | ~95% — done; some artwork missing |
| Rebrand (live DB + edge functions) | ✅ deployed 2026-12-22 (verified by live queries + `functions list`) |
| Exam taxonomy (streams, exams, subjects, classes, batch codes, marking) | ✅ in code and live DB (15 exams active, CLAT defaults) — not tested end-to-end in a browser |
| Vidhigya academic content (public copy: CLAT / AILET / CLAT PG / IPMAT / CUET) | ~90% — converted; left: BOOST, legal pages, remaining artwork |
| Dependency security | ✅ 0 npm audit vulnerabilities |

### Health check (re-run and update)

| Check | Command | Last result |
|---|---|---|
| Install | `npm install` | ✅ clean, no warnings |
| Security | `npm audit` | ✅ 0 vulnerabilities |
| Build | `npm run build` | ✅ passes (2027-01-01); main chunk 777 KB / 218 KB gzip |
| Type check | `npx tsc -p tsconfig.app.json --noEmit` | ✅ 0 errors (2027-01-01) |
| Tests | `npm test` | ✅ 281/281 (2027-01-01) |
| Dev server | `npm run dev` → http://localhost:8080 | ✅ runs; pages render with no console errors (checked in Edge) |
| Brand leftovers in repo | `grep -rIil bansal --exclude-dir=node_modules --exclude-dir=.git .` | ✅ none |
| JEE/NEET content left | `grep -rIoiE "\b(JEE\|NEET\|IIT\|AIIMS)\b" src \| wc -l` | ✅ 18 case-sensitive mentions in 10 files — only BOOST content and comments/tests for legacy stored values (was 465 / 66) |

---

## Next step

1. **Owner (Google and domain):** in Supabase set the Site URL to `https://new.vidhigya.com` and add its
   `/auth/callback` redirect URL (until then Google sign-in on that domain returns to `vidhigyaportal.vercel.app`);
   verify `vidhigya.com` in Google Search Console, publish the Google app, and sign in once.
2. **Owner (Resend):** domain verified (a test to Resend's test inbox was accepted, 2027-01-01). Left: the bounce /
   complaint webhook and its `RESEND_WEBHOOK_SECRET`, and custom SMTP in Supabase Auth.
3. **Owner:** check the live site's `/admin/<slug>`, an old address such as `/clat/` and analytics; create courses and
   batches. Changing the super admin password is postponed by the owner.
4. **Client:** renew the BSNL DLT registration; send the fee, centre and scholarship PDFs, the GST REG-06
   certificate, grievance contact, refund jurisdiction, Cashfree keys and faculty/centre photos.
5. **Then:** legal pages, BOOST rework, end-to-end QA by role, checkout QA with Cashfree sandbox keys and the old-site
   cut-over (`docs/seo-migration.md`).

---

## Module status

| # | Module | Status | Notes / main files |
|---|---|---|---|
| 1 | Auth (password, phone OTP, email verify, forced password change, single-device login) | ♻️ | `AuthContext`, `LoginPage`, `SignupPage`, OTP edge functions. Signup asks for a Vidhigya stream + class (verified by tsc/tests, not end-to-end). Choosing a centre at signup creates an approval request. The fake-OTP `mobile-otp-mock` function was deleted. Google sign-in released on login and signup (2026-12-31); the provider is enabled in Supabase (2026-12-31); a full sign-in with a real account is not yet checked. |
| 2 | Roles & permissions (super_admin / admin / center_admin / student, custom roles) | ♻️ | Works as designed in CONTEXT.md; `has_permission()` RLS. Not re-tested end to end. |
| 3 | Admin portal shell & dashboard | ♻️ | `AdminLayout`, `AdminDashboard` (58 admin pages). |
| 4 | Franchise centres (HQ + centres, staff, suspension, roll numbers, centre CMS) | ♻️ | HQ is chosen by `centres.is_hq` — live DB still has the old HQ centre row until migrated/edited. Static centre list now = Vidhigya's 8 centres (`src/data/centres.ts`). |
| 5 | Students & batches (many-to-many, bulk import, CBT setup) | 🟡 | PAN-India codes now `CLAT-XI`…`CLATPG-PG`, `IPM-*`, `CUET-*`, `JUD-PG` (unique per code). Batch rows must be created by an admin once courses exist. `bulk-import` maps stream+class → code, pages through all rows, rejects ambiguous codes. `cbt-bulk-setup` deleted (unused, phone-as-password). Centre approval (2026-12-31): `CentreRequestsPanel` on the Students page (HQ and that centre's staff), `CentreRequestNotice` on the student dashboard, table `centre_join_requests`. |
| 6 | Courses & LMS (chapters, lectures, quizzes, study material, progress) | ♻️ | Catalogue copy converted 2026-12-23; fees unknown. LMS flows not re-tested. |
| 7 | Tests, question bank, CBT kiosk, docx/CSV import | 🟡 | Exam pattern picker prefills marks/duration/sections (remaps draft questions on change); subjects follow the stream; DOCX parser understands section headers and CLAT passages; negative marks always ≤ 0; question HTML sanitised (DOMPurify). Kiosk login hardened (generic errors, exact roll match); kiosk tabs flagged via `src/lib/cbtKiosk.ts`. Unit-tested; not tested end to end. |
| 8 | Test series & registrations | ♻️ | Catalogue copy converted 2026-12-23; flows not re-tested. |
| 9 | Results, analytics, leaderboards, PDF reports, combined ranks | 🟡 | Subjects ordered by the exam's sections (`src/lib/tests/subjectOrder.ts`); partial marking now proportional (DB); result SMS field ≤ 30 chars. |
| 10 | E-store, books, module packs, checkout, coupons (Cashfree) | ♻️ | Inherited books removed from seed. Cashfree keys/merchant must be Vidhigya's — verify. |
| 11 | BOOST scholarship test (page, registration, payment) | 🟡 | **Hidden from the public site 2026-12-26** (`SHOW_BOOST` in `src/lib/features.ts`); admin screens kept. Client wants a scholarship test; rework when the PDF arrives, then set the flag to `true`. |
| 12 | Live classes (Jitsi) | ♻️ | Room prefix now `vidhigya-`. |
| 13 | Notifications: SMS (Saakshi bulk SMS), email (transactional templates), in-app | 🟡 | Transport switched to Saakshi (`_shared/saakshi-sms.ts`, mock-tested 2026-12-24). SAAKSHI_* secrets set on live 2026-12-24; credentials verified (balance call: Trans 22,366). 8 `prpsms-*` functions deployed 2026-12-24. OTP uses the DLT-approved template (sender VDHGYA) — live test sent 2026-12-24, provider accepted. Only OTP is DLT-approved: Result, payment confirmation, login credentials etc. must be registered on DLT before they deliver. Email moved from Lovable to Resend, released 2026-12-31 (API key set on live; domain verification and a real send not yet checked): `_shared/resend.ts`, a 30-second queue schedule (none existed, so queued mail was never sent) and a signed bounce/complaint webhook. |
| 14 | CMS: landing page, banners, stats, testimonials, leadership, gallery, blogs, site pages (legal) | 🟡 | Live content converted; gallery and founder photos added 2026-12-26. Left: legal pages (address, grievance contact), banners, achievement posters. |
| 15 | Public website pages (home, about, courses, centres, contact, careers, achievements, alumni…) | 🟡 | Copy converted 2026-12-23; gallery, About and founder page checked in Edge 2026-12-26, other pages not reviewed in a browser. |
| 16 | Enquiries & lead intake (website forms + `vidhigya-lp` Landing Page Studio) | ✅ | `enquiries` table with `landing_page` / `campaign` sources and UTM columns (migrations `20261212*`, `20261216*`). |
| 17 | Brand & theme (palette, logo, favicon, `Vidhigya*` components) | ✅ | Verified visually in Edge. Real photos/artwork still needed (see Roadmap). |
| 18 | Icons → `react-icons` (Lucide set) | ✅ | 224 files migrated; CMS icon names via `src/lib/iconByName.ts` (curated list). |
| 19 | Dependency security & tooling | ✅ | 0 vulnerabilities; React Router v7, Tiptap 3.35, jsdom 31, `@vitejs/plugin-react`. |
| 20 | CI/CD | ✅ | `.github/workflows/ci.yml` passed on GitHub for `19ad718`; Vercel deploys `main`. The old AWS workflow `deploy.yml` is unused. |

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
  2. `20261222110000_vidhigya_exam_taxonomy.sql` — `exams.stream`; JEE/NEET exams deactivated (not deleted, BOOST untouched); 15 Vidhigya exams; CLAT defaults (+1/−0.25, 120 min); `subtopic_quiz_questions.negative_marks` numeric(5,2).
  3. `20261222120000_security_hardening.sql` — unique PAN-India codes; proportional partial marking + 1/0 NULL fallbacks in `score_test_attempt`/`get_test_result_bundle`; drops 2 unused +4/−1 helpers; marks sign CHECKs; `cbt_verify_password` service-role only; `get_profile_lock_fields` authorises caller; EXECUTE revoked on trigger functions and `cbt_live_tests_for_batch` (anon); `search_path` on nta_* functions; 6 duplicate indexes dropped; question-bank filter + `upper(roll_number)` indexes.
  All three were tested on PGlite fixtures (idempotent, run twice) and are now applied to live.
- [x] Later migrations, also applied to live: content, founder experience and exam pattern corrections
  (`20261223*`, 2026-12-23), gallery and founder photos (`20261226100000`) and role access fixes
  (`20261226110000`, 2026-12-26).
- [x] Deploy edge functions — **done 2026-12-22**: 34 deployed by name with `--use-api`, all ACTIVE.
      **Deleted from the repo 2026-12-22, never deployed:** `seed-super-admin` and `seed-staff-user` (no auth check,
      hardcoded passwords → anyone could create a super admin), `migrate-helper` (returned the DB URL and service-role
      key to a caller holding an access key hardcoded in git), `export-all-data` (full data dump). Their hardcoded
      passwords/key remain in git history — treat them as leaked; never reuse them.
- [ ] ⏸ **Payments deferred by the owner (2026-12-22):** `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV`
      are not set, so payments fail.
- [x] SMS via Saakshi (2026-12-24): `SAAKSHI_*` secrets set and 8 `prpsms-*` functions deployed. Saakshi accepted the
      test OTP, but it did not arrive — delivery is still unconfirmed.
- [x] Regenerate `src/integrations/supabase/types.ts` — done 2026-12-22; tsc 33 → 26 errors (rest are code issues).
- [ ] SMS DLT (blocked on the BSNL renewal): register templates and match the wording in
      `supabase/functions/_shared/saakshi-sms.ts` word for word; only the OTP template is approved.
- [x] **Hosting:** the frontend is on **Vercel** (owner, 2026-12-30; URL not recorded). `vercel.json` adds the old-site
      301s and serves the app for every address. The AWS workflow below is unused.
- [x] **Deploy the frontend:** Vercel builds `main` (owner, 2026-12-31). The AWS steps below are unused. The old AWS CI (`.github/workflows/deploy.yml`) runs only on a push to
      branch `local-work`, which does not exist yet (the repo has only `main`). Needed first:
  1. AWS hosting: S3 bucket, CloudFront distribution and access keys (ideally on Vidhigya's own account).
  2. GitHub secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME`,
     `CLOUDFRONT_DISTRIBUTION_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`,
     `VITE_SUPABASE_PUBLISHABLE_KEY`; optional `VITE_META_PIXEL_ID` and variable `VITE_PUBLIC_SITE_URL`
     (sitemap). Not checked whether any are set (GitHub CLI is not signed in on this machine).
  3. Create `local-work` from `main` (2026-12-26 changes are committed and pushed, `aaa01e1`).
  4. Before going public: fix the Kota jurisdiction in the live refund policy (see Known issues).

After deploying: create courses + PAN-India batches; review live content in the admin panel.

---

## Roadmap (remaining work, in order)

**Phase 1 — Deploy & stabilise** (owner + agent)
- [x] Pending deployment above (except payments and SMS DLT)
- [x] Fix the `tsc` errors (26 → 0, 2026-12-26)
- [x] Fix `useBoostContent.test.ts` (timeline has 3 items) (2026-12-26)
- [x] Remove stale `bun.lock` / `bun.lockb` (2026-12-26)
- [ ] Set `PRIMARY_DOMAIN` in `src/lib/brand.ts` if the portal runs on a subdomain or on the bare domain (currently `https://www.vidhigya.com`)
- [x] Old-site redirect map, server rules and blog export (2026-12-30) — see `docs/seo-migration.md`

**Phase 2 — Exam taxonomy** ✅ done, DB deployed
- [x] Define Vidhigya verticals, exams, subjects/sections, class levels, marking schemes in `src/lib/constants.ts` + `examPattern.ts` (2026-12-22)
- [x] New PAN-India batch codes per vertical (migration + `bulk-import` code map) (2026-12-22)
- [x] Update signup / profile target-exam options, question-bank filters, test creation, DOCX/CSV import, result subject breakdowns (2026-12-22)
- [x] Existing JEE/NEET data: live DB has none; JEE/NEET `exams` rows are deactivated, not deleted
- [ ] End-to-end test of the taxonomy on a deployed environment (create test per exam, import DOCX, attempt, result, SMS text)

**Phase 3 — Content conversion** 🟡 (code + live CMS done 2026-12-23; verified by grep, tsc, tests, build, live queries; only partly reviewed in a browser)
- [x] Landing page (`LandingPage.tsx`): streams, pillars, programmes → CLAT/AILET/CLAT PG/IPMAT/CUET (brochure §3)
- [x] Courses page & course detail fallback data → Aspire, Vision+, Target, Vision, Rapid (brochure §3.1); no fees (unknown)
- [x] Achievements / alumni / toppers → brochure §5 results (present as "Vidhigya reports…")
- [x] Test series catalogue, tests landing, live classes landing, e-store, admissions, association, career copy
- [x] Centre detail page copy — [ ] BOOST (keep, rework, or remove — owner decision)
- [ ] Legal pages (privacy, terms, refund, disclaimer) with Vidhigya's legal entity

**Phase 4 — Assets** 🟡
- [x] Founder photos and image/video gallery (2026-12-26)
- [ ] Centre photos, faculty photos, course thumbnails, landing banners, achievement posters, BOOST logo

**Phase 5 — QA & launch** 🟡
- [x] Public pages smoke test in Edge on a local server (30 routes: console errors, failed requests, broken images, 375 px overflow) (2026-12-26)
- [ ] End-to-end test each role: student signup → course → test → result; centre admin; super admin; CBT kiosk; checkout (Cashfree sandbox)
- [ ] Verify Cashfree, SMS, email credentials are Vidhigya's
- [ ] Run CI deploy workflow; check sitemap and SEO tags

---

## Decisions needed from the owner

- ✅ **Taxonomy — confirmed by the owner 2026-12-22** (kept here for reference):
  - Streams: Law UG, Law PG, Management, CUET, Judiciary. Judiciary subjects: General Knowledge, English, Law.
  - Class levels: Class 11, Class 12, Class 12 Passed, Graduate / LL.B. Final Year, LL.B. Graduate, Working Professional. Batch class codes XI / XII / XIII (= 12th passed) / PG.
  - CLAT section counts derived from brochure weightage (24/30/30/24/12 of 120). IPMAT Indore 90 Qs (QA 15 short answer + 30 MCQ, VA 45) — confirmed by Vidhigya 2026-12-23. CUET counts left blank (conflict #6). AILET PG / CUET PG marks left blank.
  - Global marking default is CLAT (+1/−0.25, 120 min). Bank questions default to it.
  - `profiles.target_exam` stores the stream; courses/books/test series store the exam name.
  - 9039799000 is on WhatsApp (owner confirmed 2026-12-22); enquiry thank-you uses `wa.me/919039799000`.
- **Scholarship test (BOOST):** Vidhigya wants one (client 2026-12-23); eligibility, fee, slabs and dates coming as a PDF. Rework BOOST for Vidhigya when it arrives.
- **Legal entity** (received 2026-12-26): SCHOOL OF SKILLS EDUTRAINMENT SOLUTIONS PRIVATE LIMITED. GSTIN 23AATCS7957E1ZT (from the client's GST REG-25 provisional certificate, 26/06/2017; it shows no address). Still needed: registered address (GST REG-06 certificate) and grievance contact. Legal pages not yet updated.
- **SMS DLT:** Vidhigya's BSNL DLT portal registration must be renewed; the renewal payment is failing (2026-12-26). Likely why the test OTP was not delivered (unconfirmed). Template IDs can't be obtained until renewed.
- ✅ **Course price 0 = fee not published** (decided 2026-12-30): Enroll becomes "Enquire Now" and records an enquiry.
  Students never had permission to self-enrol, so the old free path could only fail. Change if a truly free course is needed.
- **Copy to approve (not in the brochure):** AssociationPage partnership benefits; CenterDetailPage `DEFAULT_FACILITIES`
  (claims e.g. the 12-hour Focused Zone library for every centre); CourseDetailPage lists all 8 centres for every course;
  "Free Counselling" badges; CareerPage BFTP (faculty training) card.
- **franchise_contacts:** two "Karnataka Business Associate" rows are probably the former brand's — delete?
- ✅ **Portal domain:** main site = www.vidhigya.com, replacing the existing site (client 2026-12-23); subdomains only for inner segments if needed. Needs an SEO migration plan (301 map of old URLs, Search Console change, sitemap) before cut-over.
- **Waiting on client PDFs:** course fees / batch dates / timings / duration; programmes and facilities per centre; scholarship test details.
- **Media:** founder photos received in public/Mentors/ (Baahul 1335×1567, Kritii 1671×2053, Samip 648×648 — square, below the 800×1000 target); WebP versions live in the repo (2026-12-26); faculty photos requested at 4:5, min 800×1000.
- ✅ **Head office** — confirmed by Vidhigya 2026-12-23: Indore = Head Office, Bhopal = Corporate Office, all others = Centre (in code: `centres.ts` `isCorporateOffice`, About page).

---

## Known issues

- One account on live: the first super admin (created 2026-12-31). Change its initial password after first sign-in.
- Saakshi password: owner changed it and chose to leave the app's secret as it is (2026-12-30). SMS and login OTPs
  may fail; set `SAAKSHI_PASSWORD` if they do.
- **No published courses in the live database** (checked with the public key 2026-12-30); course pages show fallback content.
- **Centres are live** (2027-01-01): eight published, Indore is HQ (manual roll numbers); the others number as
  `BPL01…`, `DEL01…`, `NOI01…`, `RAN01…`, `BIL01…`, `GWL01…`, `PRJ01…`.
- **Old-site cut-over:** follow `docs/seo-migration.md`. Blog posts, images and PDFs are exported but not yet hosted.
- **Student data was in a public repo.** `src/data/cbtRoster.json` (84 students of the previous institute, many
  minors) was removed from all history and force-pushed on 2026-12-30. GitHub may still serve the pre-rewrite commit by
  its hash until GitHub Support purges it (or the repo is deleted and recreated); the repo is public.
  Old clones must be re-cloned, not pushed. Treat as a data-protection incident. The pre-rewrite backup outside the repo
  contains the data — delete it once no longer needed.
- **Open security and payment items** are listed in `../_qa/open-security-items.md`, outside this public repository.
  Read it before working on sign-up, roles, centres, OTP or Cashfree.
- **Fixed and released 2027-01-01:** tests now auto-submit at time-up (server time), the autosave text, the blog
  view counter, load errors that looked like empty lists, and missing `<Seo>` tags.
- **Students have no "forgot password"** screen; they can use Google with the same email, or OTP once their number is
  linked.
- **OTP sign-in needs a verified number** since 2027-01-01: a number typed at signup is linked only
  after a one-time code, or when staff enter it.
- **Smaller, still open:** question images use long-lived links; a published test's instruction images are visible
  before it opens; BOOST payment retry reuses the Cashfree order id (unverified); the course payment SMS says
  "BOOST Exam"; only a super admin can save the BOOST page.
  saves every 15 s (it is 20 s).
- **Performance:** SMS sends one student at a time; DOCX parsing runs on the main thread;
  database advisor performance warnings (`auth_rls_initplan`, `multiple_permissive_policies`).
- **Live refund policy** (`site_pages` slug `refund-policy`) says jurisdiction is **Kota (Rajasthan)** — inherited from the previous owner. Needs the client's correct jurisdiction, and approval of the rest of the policy.
- `/boost` is hidden but still has JEE / NEET / Kota wording inside it; rewrite before showing it again.
- Kiosk flag (`src/lib/cbtKiosk.ts`) is client-side UX only (skips single-device check); grants no access.

- Main JS chunk 770 KB (build still warns above 500 KB); shipping only the Lucide icons in use would save about 60 KB.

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
- 2026-12-23 — **Phase 3 content conversion**: 4 parallel agents (landing/courses, catalogue/info pages, app/admin copy, live CMS migration) + a fact/security/scalability review that fixed invented copy (job role, eligibility, response-time promises, admin stats), merged 5 diverging exam-matching helpers into `src/lib/examStream.ts` (+tests) and narrowed a migration DELETE. Applied `20261223100000_vidhigya_content.sql` to live after a JSON backup (site_stats, site_testimonials, achievements page, landing config, Kota franchise contacts); verified 0 JEE/NEET rows left. Verified: tsc 26, tests 114/115, build ✅. BOOST and legal pages untouched (owner decisions).
- 2026-12-23 — Brochure conflicts #8 (IPMAT Indore), #11 (ILI) and #12 (CUET PG) resolved by Vidhigya: updated the KB, `src/lib/examPattern.ts` (CUET PG = CBT 75 Qs / 90 min / +4 −1; IPMAT Indore sections; new `ili` pattern) and applied `20261223110000_exam_pattern_corrections.sql` to live (15 active exams). Verified: live query, tsc 26, tests 114/115. Conflicts #1–#7, #9, #10, #13, #14 still open.
- 2026-12-23 — Client-confirmed brochure facts applied (KB, portal, live DB): founders 16/13 yrs (`20261223120000_founder_experience.sql`), Indore Head Office / Bhopal Corporate Office badges, 35 LAWgical modules, IIM seats Sirmaur 170 / Ranchi 60 / Amritsar 120, Sanjeet 99.04 %ile. Verified: live query, tsc 26, tests 114/115. Open: spelling variants (list sent to client), IPMAT 21 / CUET 19 module counts, CUET conflicts #6/#7 (rest), addresses #3/#4.
- 2026-12-23 — Client answers recorded: scholarship test wanted (PDF pending), legal details reportedly shared, main domain www.vidhigya.com (replaces existing site), fees/batches/centre facilities via PDF. Checked founder photos in public/Mentors/ and the photo slots (leadership card 80 px circle, detail page 4:5 portrait) to give the client a size spec. No code changes.
- 2026-12-24 — SMS provider switched from PRPSMS to Saakshi bulk SMS (`supabase/functions/_shared/saakshi-sms.ts`; exported names and edge-function names unchanged). Sender ID/route/channel from secrets; credentials redacted from errors (provider is HTTP-only). Verified with a 14-check mocked harness (parsing, URL encoding, API-key auth, schedule format, redaction) and a live probe with dummy credentials (no SMS sent). Not deployed; secrets not set. Admin result pages no longer name the provider.
- 2026-12-24 — Renamed `_shared/prpsms.ts` → `_shared/saakshi-sms.ts` (exports `sendSms`, `getSmsBalance`, `SmsSendResult`); 8 edge functions updated. Edge-function names (`prpsms-*`) kept: deployed endpoints used by the web app and likely the mobile app. Re-ran the 14-check harness ✅. Owner added Saakshi credentials to `supabase/functions/.env` (git-ignored); secrets not yet set on live.
- 2026-12-24 — Set 6 `SAAKSHI_*` secrets on live (from a cleaned temp copy of `supabase/functions/.env`, values never printed). Verified credentials with a direct GetBalance call: Trans 22,366 credits, Promo 0. Functions not yet redeployed.
- 2026-12-24 — Deployed the 8 SMS edge functions (`prpsms-balance`, `-broadcast`, `-send-combined-result-sms`, `-send-otp`, `-send-result-sms`, `-send-transactional`, `-templates`, `-verify-otp`) with the Saakshi transport; CLI reported "Deployed Functions.". No real SMS sent yet.
- 2026-12-24 — OTP SMS switched to Vidhigya's DLT-approved OTP template (`prpsms-send-otp`, new `OTP` entry in `_shared/saakshi-sms.ts`; valid-till shown in IST). Redeployed the 8 SMS functions. Live test: `prpsms-send-otp` → owner's test number, `sms_send_log` status sent, Saakshi accepted it with a message id. Handset delivery to be confirmed by the owner. Other templates not yet DLT-approved.
- 2026-12-24 — Test OTP was accepted by Saakshi (1 Trans credit used) but NOT received on the handset. `sms_send_log.provider_msg_id` now stores `<JobId>:<MessageId>` (GetDelivery needs the numeric JobId); redeployed the 8 SMS functions, harness 16/16. Open: find the failure reason in the Saakshi delivery report; RESULT template approved on the panel but has no DLT template id yet (needs the operator DLT portal).
- 2026-12-24 — Event videos: converted 85 iPhone .MOV (3.6 GB) in 8 `public/` event folders to web MP4 (H.264 ≤1080p 30 fps, AAC, faststart, metadata/GPS stripped; 580 MB). Verified each MP4 (plays, duration ±0.5 s, audio kept), then moved the .MOVs to `F:\Vidigya\_media-backup\vidhigyaportal-mov\` (85/85, same paths) and unstaged them from git. No page uses these videos yet.
- 2026-12-26 — Website gallery filled: 12 videos (720p MP4 + poster) and 12 photos (WebP) from the newest usable event footage, 48 MB in `public/gallery/`; founder portraits as 4:5 WebP in `public/Mentors/`; About thumbnails anchored to the top. Applied `20261226100000_gallery_and_founder_photos.sql` to live. Unused event media (172 files, 596 MB) moved to `F:\Vidigya\_media-backup\vidhigyaportal-unused\`. Verified: all videos decode, Edge screenshots of /gallery/images, /gallery/videos, /about, /about/samip-mohan on a local server, tsc 26, tests 114/115, build ✅. Media URLs resolve on the live site only after the frontend is deployed.
- 2026-12-26 — Recorded the client's legal entity name and the BSNL DLT renewal blocker. No code changes.
- 2026-12-26 — Recorded the GSTIN from the client's GST certificate. No code changes.
- 2026-12-26 — Committed and pushed everything to `main` as `058218e`.
- 2026-12-26 — Brought stale sections of this file up to date (snapshot, health check, next step, module status, pending deployment). No code changes.
- 2026-12-26 — Stabilisation and public-page QA (not committed): type errors 26 → 0 and tests 115/115; fixed four real bugs found on the way (saving a live-class template always failed on a dropped `teacher_id` column; admin credential "copied" tick never showed; two forms ignored custom error messages under Zod 4; role change guarded against "no role"); removed bun lock files. Verified: tsc, tests, build, Edge check of public routes. Found: Kota jurisdiction in the live refund policy; old wording on `/boost`. The fixed admin actions were not exercised in a browser.
- 2026-12-26 — Hid BOOST from the public site (route redirects home, menu/landing/course/achievements links and FAQ removed). Created 3 labelled QA accounts on live and ran a read-only sign-in test from a local server: student 4/8 pages clean, centre admin 17/18 (the one redirect looks intended), super admin 41/44. Wrote (not applied) `20261226110000_fix_role_access.sql` for the failures and updated the app code to match. Verified: tsc 0, tests 115/115, build ✅; the migration has not been executed anywhere.
- 2026-12-26 — Tried to apply `20261226110000_fix_role_access.sql` (owner approved): **not applied**. The Supabase CLI is now signed in to a different account (only "jaijinendratech's Org"), which gets 403 on `ukorxpsbwnygfnuacoql`. Sign in with the account that owns the Vidhigya project, then `db push`, re-run the role test and remove the QA accounts.
- 2026-12-26 — Applied `20261226110000_fix_role_access.sql` to live. Verified: permission queries (meeting links still not readable from the table, anon not granted), role sign-in test run twice: student 7/8 (the other is the expected admin redirect), super admin 44/44, centre admin 15/18 (expected redirect, plus the two refusals under Known issues). Deleted the 3 QA accounts and confirmed no user, role, staff or profile rows remain. Not exercised with data: joining a live class, test rank, re-attempt, editing a class.
- 2026-12-26 — Updated **Pending deployment**: added the later migrations, corrected the SMS note and listed what the frontend deploy needs. No code changes.
- 2026-12-30 — Unattended pass (not committed, nothing changed on live): removed the centre admin's failing Test Series Registrations link and guarded two admin pages; ₹0 courses now take an enquiry; removed the fake notifications page and `lovable-tagger`; fixed a new npm audit warning; registered legal name in the footer; sitemap no longer lists JEE/NEET or BOOST and now lists centre pages; old-site redirects (63 exact + 7 prefix rules), server 301 rules and export of 328 blog posts + 406 files; kiosk login rate limit (10 per roll and 300 per address in 15 min). Verified: tsc 0, tests 130/130, build ✅, audit 0, redirects in Edge, rate limit SQL and function against a local Postgres (PGlite). Blocked: Supabase CLI signed in to another account.
- 2026-12-30 — Rewrote git history to remove the student roster and force-pushed `main` (files unchanged, commit hashes changed). Applied `20261230100000` and deployed `cbt-login` (verified live: 429 after 10 wrong tries). Added `vercel.json`; removed the unused `EnrollmentModal`. Ran an end-to-end test on live with temporary data, then deleted it: test create → take → score → rank → re-attempt and kiosk login work; found the student write holes above. Wrote `20261230110000` for them — verified on PGlite only; the push to live was blocked pending owner approval. Verified: tsc 0, tests 132/132, build ✅, audit 0. Not committed.
- 2026-12-30 — Applied `20261230110000_protect_self_service_writes.sql` to live (owner approved). Verified: end-to-end test with temporary data 41/41 (test create → score → rank → re-attempt, kiosk login, live class access, and each former student write hole now closed); temporary data deleted and counts confirmed. Not covered: checkout/payments (no Cashfree keys), SMS, and screens in a browser for these flows.
- 2026-12-30 — Committed and pushed the 2026-12-30 work to `main`. Verified before the commit: tsc 0, tests 132/132, build ✅, no secrets found in the changes. The Vercel build of this push is not yet checked.
- 2026-12-31 — Created the first super admin on live (verified: sign-in works, role `super_admin`, profile present). Owner decided to take no further action on the cached roster commit `7a7e05a` (still served on 2026-12-31; repo still public).
- 2026-12-31 — Staff sign-in moved to `/admin/<slug>` (`VITE_ADMIN_LOGIN_SLUG`, value in the untracked `.env.local`; added `.env.example`). Signed-out visitors to other `/admin` pages get a 404. **Vercel needs the same variable**, otherwise it keeps `/admin/login`. Password change for the super admin is in the portal (My Profile); there is no email reset for staff. Verified: tsc 0, tests 139/139, build ✅, browser check on a local server (404s, sign-in at the slug, profile, sign-out). Changing the password was not exercised. Not committed.
- 2026-12-31 — Phase 5 QA started: swept all static admin routes at 1366 and 390 px with database writes blocked. Found the missing `lessons`/`schools` read grants (migration written, not applied) and that forced password change was never enforced (fixed; redirect checked in Edge with a browser-only flag, the change itself not exercised). Schools page now loads contacts through `admin_get_school_contacts`, so an edit cannot blank them. Verified: tsc 0, tests 141/141, build ✅. Student screens, checkout and pages needing data are not yet covered. Not committed.
- 2026-12-31 — Applied `20261231100000` to live (owner approved). Verified: column permissions read back as intended, Schools screen loads cleanly. Signed-out reads of `lessons` still fail because `anon` lacks `chapters`; wrote `20261231110000`, not applied.
- 2026-12-31 — Applied `20261231110000` to live (owner approved). Verified signed out: `chapters`, `lessons` and `course_reviews` readable; `lessons.video_url`, `course_resources` and `schools` refused.
- 2026-12-31 — Four parallel agents, then a code review (not committed, nothing deployed or applied). Database permission
  audit (migration `20261231200000`); edge function security fixes (25 functions, migration `20261231300000`); public and
  student screen QA with a mocked backend (a failed test submit no longer reports success, login returns to the page
  asked for, course files open through signed URLs, mobile overflow fixes); route and library lazy loading, CI workflow
  (`.github/workflows/ci.yml`, not yet run on GitHub), SEO tags, sitemap and headers; Vercel Analytics and Speed Insights
  with query strings and the admin slug stripped; Meta pixel off on `/admin`. Fixed six review findings. Verified: tsc 0,
  tests 196/196, build ✅, audit 0. Edge functions were not run (no Deno); Vercel headers and signed-in flows against the
  real backend are unverified.
- 2026-12-31 — **Released** (owner approved): deployed the 25 changed edge functions and applied `20261231200000` and
  `20261231300000` to live, then committed and pushed to `main`. Verified: all 25 functions answer a preflight request;
  `manage-admin` rejects a forged token with 401; unique roll-number index and new buckets present; signed-out reads of
  public tables work and private ones are refused. Not exercised: the functions' signed-in actions. Also fixed the editor
  error in `supabase/functions/tsconfig.json` (`ignoreDeprecations` value not valid before TypeScript 6).
- 2026-12-31 — Verified the release push: CI check passed and the Vercel deployment succeeded for `19ad718`.
- 2026-12-31 — Built centre approval (owner decision): signing up as a centre student now creates a request that HQ or
  that centre's staff approve or reject; the database ignores a centre sent directly by the browser. Email sender moved
  to `vidhigya.com`; old site name removed from `platform_settings` (same migration). Verified: 28 checks on a local
  Postgres (PGlite) with the live permission functions, tsc 0, tests 200/200, build ✅. **Not applied, deployed or
  pushed**; the new screens were not checked in a browser.
- 2026-12-31 — **Released centre approval** (owner approved): applied `20261231400000` to live, deployed
  `send-transactional-email`, committed and pushed. Verified: live permissions and triggers read back as intended, the
  function answers a preflight request. A real signup and approval has not been run on live. Owner chose Resend for email
  and asked for Google sign-in.
- 2026-12-31 — Built (not applied, deployed or pushed): email through Resend with a scheduled queue worker and signed
  webhook; Google sign-in on login and signup, an optional centre request for Google users
  (`20261231500000`), and return to the requested page. Verified: tsc 0, tests 211/211, build ✅, local Postgres checks
  for both migrations (queue extensions stubbed), Edge screenshots of login and signup with the provider faked on and
  off. Not verified: a real Resend send, a real Google sign-in, the profile dialog in a browser, the functions on Deno.
- 2026-12-31 — **Released Resend email and Google sign-in** (owner approved): applied `20261231500000` and
  `20261231600000` to live; deployed `process-email-queue`, `send-transactional-email` and
  `handle-email-suppression`. Verified on live: the queue schedule is active and its first run succeeded, students
  but not visitors can request a centre, and unsigned or forged calls to the functions are refused. Not done: the
  email secrets on live. Not verified: a real email or Google sign-in.
- 2026-12-31 — Set `RESEND_API_KEY` and `SITE_URL` on live (owner approved; verified both names are listed). Not
  verified: that `vidhigya.com` is verified in Resend, or a real send.
- 2026-12-31 — Owner enabled Google sign-in. Verified on the live site without signing in: the button shows on login and
  signup, it opens Google's sign-in page without an error, and a cancelled sign-in returns to `/auth/callback`.
- 2027-01-01 — Built, **not released**: the eight centres (Indore is HQ); tighter access rules (suspended centres,
  custom roles, course grants, phone sign-in, forced password change, test material); coupon and payment confirmation
  fixes; auto-submit, load errors, blog counter and SEO tags; email and password sign-in for students (there was none);
  removed an unsourced "45+ Years Legacy" figure from the Centres page. Two independent reviews, findings fixed.
  Verified: tsc 0, tests 281/281, build ✅, local Postgres checks per migration, public pages of the built app in Edge
  against live data. Not verified: edge functions on Deno, real Cashfree, signed-in screens in a browser, the new
  storage rules against real Storage.
- 2027-01-01 — **Released** (owner approved): applied the five `20270101*` migrations, deployed 23 edge functions and
  set `SITE_URL` to `https://new.vidhigya.com`. Verified on live: eight published centres, visitors cannot run the
  payment database functions, all 23 functions answer a preflight, and calls without a signed-in user are refused. Not
  verified: signed-in actions of the functions, real payments, image uploads by centre staff.
