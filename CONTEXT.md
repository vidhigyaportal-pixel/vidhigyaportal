# Vidhigya Portal — Context

An education platform (Vite + React + TypeScript + Supabase) for **Vidhigya**: a public
marketing site, a student learning app, and an admin back office (super-admin, admin,
and centre-admin all operate within/around it). This document captures the shared
language of the domain so changes stay consistent. Work status and the remaining
roadmap live in `PROGRESS.md` — update it after every change.

**Who Vidhigya is.** A test-prep institute founded in 2014 (head office: Indore, M.P.)
for law (CLAT, AILET, CLAT PG / LLM — sub-brand *Vidhigya AfterCollege*), management
(IPMAT and other integrated BBA/BMS–MBA exams) and CUET. Centres: Indore (HQ), Delhi,
Noida, Bhopal, Ranchi, Bilaspur, Gwalior, Prayagraj. Website www.vidhigya.com,
info@vidhigya.in, 9039799000. **The single source of brand facts is the brochure
knowledge base** (`vidhigya-lp/knowledge/Vidhigya_Brochures_Agent_Knowledge_Prompt.md`,
also mirrored in `vidhigya-lp/src/kb/data.ts`). Never invent fees, batch dates,
results or people; facts the brochures don't contain are unknown, and brochure
conflicts (its §7) must be surfaced, not silently resolved.

> The codebase started as a fork of another coaching institute's JEE/NEET portal and
> was rebranded on 2026-12-22. The platform mechanics below (roles, centres, batches,
> tests, CBT, store) are reused as-is; much of the *academic* content (streams, exam
> patterns, course catalogue, landing copy) is still JEE/NEET-shaped and is being
> converted — see "Rebrand status" at the end.

## Brand & UI conventions

- **Colours** — Tailwind `vidhigya-*` tokens backed by CSS variables in
  `src/index.css`: `purple` `#53067a` (primary) with `purple-dark` / `purple-light`,
  `orange` `#f26f43` (accent, CTAs) with `orange-dark` / `orange-light`, `ink`
  (text), `mist` (secondary text), `cream` (tinted panels), `plum` (deep background).
  Semantic shadcn tokens (`primary`, `secondary`, `accent`, `ring`, `sidebar-*`) map to
  the same palette. Orange buttons with white text fail WCAG AA for small text — prefer
  bold/large text or dark plum text on orange.
- **Brand components** — `src/components/vidhigya/` (`VidhigyaButton`, `VidhigyaBadge`,
  `VidhigyaCard`, `VidhigyaDecor`, `VidhigyaLogo`, `VidhigyaStat`).
- **Logo / favicon** — `public/logo.png` (purple wordmark), `public/favicon.png`,
  `public/apple-touch-icon.png` (purple "V" mark), shared with `vidhigya-lp`.
- **Icons** — `react-icons`, Lucide set only (`react-icons/lu`), for one consistent,
  lightweight look. Import with a local alias, e.g.
  `import { LuArrowLeft as ArrowLeft } from "react-icons/lu"`. The icon type is
  `IconType` from `react-icons`. `main.tsx` sets an `IconContext` default size of 24px
  (Tailwind size classes / `size` props override it). Icons stored **by name** in CMS
  data (e.g. `"Trophy"`) are resolved with `iconByName()` in `src/lib/iconByName.ts`.
  `lucide-react` is no longer a dependency.
- **Static brand facts** used as CMS fallbacks live in `src/content/vidhigya/about.ts`
  (founders, head office, centres) and `src/data/centres.ts` (centre list), each with
  its brochure source tag.

## Actors & Roles

The app resolves **one primary role per user** (`AuthContext.resolveRoleFromServer`),
by priority: `super_admin` > `admin` > `center_admin` > `student`. Server-verified via
the `has_role` security-definer RPC against `user_roles`.

- **Super Admin** (`super_admin`) — top tier. Full access to `/admin/*`, including
  revenue, settings, refunds, and the only one who can create/edit **roles** (see
  below). Always bypasses custom-role permission checks.
- **Admin** (`admin`) — staff back-office user under `/admin/*`. Full access *unless*
  a custom admin role is assigned (then gated per-module by `has_permission()`).
- **Centre Admin** (`center_admin`) — manages one Vidhigya **centre**. Granted
  automatically by a DB trigger when a `centre_staff` row is inserted. Signs in at
  `/admin/login` and lands in the **same `/admin/*` portal** as admin/super_admin, but
  `AdminLayout` shows them a **fixed 9-tab subset** ("My Centre" nav group) instead of
  the general admin menu — see "Centre admin portal" below.
- **Student** (`student`) — default role; the main learning app.

**Removed entirely:** `teacher` and `mentor` roles, the teacher portal (`/teacher/*`),
doubt-solving (`doubts`/`doubt_answers` tables, `/doubts`, `ai-doubt-solver`), the
public `/educators` page, and the old `/center/*` portal UI. `teacher`/`mentor` remain
as unused values in the `app_role` Postgres enum (Postgres can't drop enum values in
place cheaply; harmless since nothing assigns them).

## Multi-Centre / HQ model

Centres run on a **franchise model**: an operator runs a **centre** independently. One
centre is special:

- **HQ** — the centre with `centres.is_hq = true`. For Vidhigya this is the **Indore
  head office**. HQ is the only centre allowed to create **global online courses**
  (sold to anyone) and it owns all platform-level data. HQ can create online + offline
  content of every kind. Code never hard-codes the HQ city: it reads `is_hq`.
- **Franchise centre** — every non-HQ centre. Creates its **own offline** courses,
  tests, and test series for its own students. **Cannot** create or sell online
  courses (online is HQ-only). Whenever this doc says "centre" as distinct from HQ, it
  means a franchise centre; **HQ is the exception to centre rules.**

**Content ownership & visibility:**
- All content (courses, tests, test series, batches, gallery, students) is owned by a
  centre via a `centre_id`. Pre-existing data was backfilled to HQ.
- Three content scopes: **global** (HQ-created, visible to every franchise student),
  **centre-local** (created by a centre — incl. HQ — for its own students only), and
  other centres' local content (never visible). HQ can **optionally flag** a course /
  test / test series as global via **`is_global`**; unflagged HQ content is HQ-local.
  **Online courses are always global** and are the only courses sold in the public
  e-store. **Franchise courses are offline-only, centre-local, and assigned by the
  centre (never sold online).**
- A **franchise student sees**: their own centre's local content + all HQ-global
  content. They do **not** see HQ-local content or other franchises' content.
- `courses.mode` (Online/Offline/Hybrid/Residential) is a descriptive label;
  access/visibility is driven by `centre_id` + `is_global`, not by `mode`.

**Gallery scope:** the global `gallery_albums` (public `/gallery`) is owned by HQ and is
the site-wide public gallery. Franchise centres use their own `centre_gallery` (shown
on their public centre page).

**Batch (centralized):** franchise centres don't get their own per-centre batches.
Every franchise student is assigned one of the **PAN-India batches**
(`course_batches` with `centre_id IS NULL`, `course_id` set), keyed by stream × class.
The current six (`J-XI`, `J-XII`, `J-XIII`, `M-XI`, `M-XII`, `M-XIII`) are inherited
JEE/Medical streams and need redefining for Vidhigya's verticals (CLAT, IPMAT, CUET,
CLAT PG). `create_standard_batches()` (trigger `trg_centre_create_batches` on centre
creation) is a **no-op**. **HQ keeps its own course-linked classroom batches**,
never touched by the trigger. Any query/UI that lists "batches for centre X" **must**
include `centre_id IS NULL` rows alongside that centre's own — `scopeQueryToCentre()`
does this by default; hand-rolled filters (`b.centre_id === primaryCenterId`) must add
`|| b.centre_id === null` (see `AdminStudentsPage`, `CreateTestPage`,
`CbtSettingsPanel`). `bulk-import`'s franchise-student fallback (no `batch_code`)
resolves the PAN-India batch by stream+class via a fixed code map.

**Batch membership is many-to-many:** a student can belong to several batches (e.g. a
classroom batch + a test-series batch) via **`student_batches(user_id, batch_id)`** —
the source of truth for every "is this student in batch X" check (CBT targeting,
result sheets, batch counts, SMS audiences). `profiles.batch_id` is **deprecated** but
kept as the *primary* (classroom) batch; `trg_sync_primary_batch` mirrors it into
`student_batches`, and a primary change moves only that one row, so single-batch
writers (bulk-import, center-create-student) never strip an additional
batch. The Students edit modal saves the full set through `manage-student`
(`batch_ids`). Centre scoping of centreless students reads the primary batch.

**Offline students:** `profiles.is_offline_student` marks a classroom (offline) student
of a centre (set at signup or by the provisioning edge functions via the auth metadata
key of the same name). It was renamed from the fork's brand-specific column name by
migration `20261222100000_rebrand_vidhigya.sql`.

**Roll number:** franchise centres auto-assign a roll on student creation, format
`{CITY_CODE}{CENTRE_CODE}{SEQ}` — e.g. `BPL010001` = Bhopal, centre `01`, student
`0001`. City code is shared by all centres in a city; centre code is unique within the
city; sequence is per-centre. **HQ is exempt** — it keeps manual / CSV-provided roll
numbers.

**Course validity:** a course has a fixed **`end_date`**; every enrollment loses access
after that date. `enrollments.expires_at` mirrors `course.end_date`. Course access
checks (client + RLS) must honour it.

**Centre suspension:** super admin can **suspend** a centre (e.g. unpaid annual fee).
While suspended: all students AND staff of that centre are blocked from logging in on
every path (password, OTP, CBT); existing sessions are kicked; centre admin cannot act;
the centre is hidden from the public `/centres` listing/detail. Content is dormant, not
deleted. Fully reversible.

**Centre code:** `centres` has `city_code` (3 letters, shared by all centres in a city)
and `centre_code` (2 digits, unique within the city). The super-admin centres table
shows the full prefix (e.g. `BPL01`). HQ may leave these blank (manual rolls).

**Course store/visibility:** the public e-store shows **only global online courses**.
Franchise offline courses are **assigned** by the centre (enrollment / bulk import) and
appear only in the student's *My Courses*. A student's course list = their
`enrollments` (assigned offline + purchased online).

**Centre roles:** five preset **scope='centre'** roles are seeded — Centre Admin, HR,
Frontdesk, Academics, Content Manager — each with a default permission grid that super
admin can retweak in the **Add Role** modal (module × view/create/edit/delete/export).
Module keys are shared with the admin catalog wherever the underlying table is the same.

**Career enquiry:** the public career form has a **preferred-centre dropdown**
(published, non-suspended centres). It sets `enquiries.centre_id`; the application lands
in that centre's **Enquiries** tab; HQ/super admin still sees all.

**Campaign leads:** the separate `vidhigya-lp` app (Landing Page Studio) inserts its
leads into `public.enquiries` with `source = 'landing_page'` using the public key (RLS
allows anonymous inserts only); its own tables (`lp_*`) are service-role only.

## Centre admin portal (merged into /admin/*)

`ProtectedAdminRoute` allows `center_admin` in addition to admin/super_admin, because
the admin pages hard-code `/admin/...` navigation and reusing proven components beats
rebuilding them. `AdminLayout` detects `isCenterAdmin` and renders a **separate, fixed
nav list** built from one hard-coded module-key allowlist, further filtered by that
user's own `role_permissions` if they have a custom sub-role:

| Tab | Reused page | Table(s) |
|---|---|---|
| Students | `AdminStudentsPage` | `profiles` |
| Student Analysis | `AdminStudentReportsPage` | `profiles`/`test_attempts`/`enrollments` |
| Courses | `AdminCoursesPage` + `CreateCoursePage` | `courses` (centre-owned, offline-only) |
| Batches & CBT Setup | `AdminBatchesPage` | `course_batches` (view only — franchise admins can't create) |
| Test Platform | `AdminTestPlatformHub` | `tests`/`test_series`/`test_questions` (centre-owned) |
| Enquiries | `AdminEnquiriesPage` | `enquiries` (`source_type='website'`) |
| Centre Support | `AdminCenterSupportPage` | `enquiries` (`source='center_support'`) |
| Gallery | `AdminCentreGalleryPage` | `centre_gallery` — NOT the admin "Gallery" (`gallery_albums`, site-wide) |
| News & Updates | `AdminNewsUpdatesPage` | `centre_updates` |

**Data scoping is RLS's job, not the UI's.** The reused pages do no client-side
`centre_id` filtering — a centre user's queries are bounded by RLS
(`has_permission(..., centre_id)`), while admin/super_admin's `is_admin_or_super()`
bypass sees everything. This is why `has_permission()` **must** take the row's
centre_id — without it, reuse would let one centre edit another's data.

**Course/test/series creation** (`CreateCoursePage`, `CreateTestPage`,
`CreateTestSeriesPage`) detect `isCenterAdmin`: if true, force
`centre_id = useCenterAdmin().primaryCenterId` and `is_global = false` (hiding the
toggle; Course's Mode dropdown excludes "Online"); otherwise default to HQ with the
toggle visible. Shared logic: `src/lib/centreOwnership.ts` (`resolveContentOwnership`).

**Landing/redirect:** `center_admin` has no dashboard — `homeForRole()`
(`ProtectedRoute.tsx`), `LoginPage`, and `AdminLoginPage` send them to
`/admin/students`. Both `/center/*` and `/centre` redirect there too.

**CBT passwords:** `admin-set-cbt-password` / `admin-bulk-cbt-passwords` verify the
target student belongs to a centre the caller staffs (shared
`supabase/functions/_shared/authz.ts` → `resolveCallerAccess()`), returning
`forbidden_wrong_centre` per out-of-scope row. CBT kiosk students are ordinary
student accounts that sign in with roll number + password through `cbt-login`;
`CbtLoginPage` flags the browser tab as a kiosk session (`src/lib/cbtKiosk.ts`), which
exempts it from single-device enforcement and sends students to `/cbt/submitted`.

**Enquiry routing:** `AdminEnquiriesPage` excludes `source='center_support'` so Centre
Support tickets never double-appear; both pages have the admin/super_admin centre filter.

**Scalability:** every centre-scoped table on a live query/RLS path is indexed (`tests`,
`test_series`, `centre_banners`, `centre_gallery`, `centre_updates`, `course_batches`);
`useCenterAdmin()` skips its query for non-`center_admin` sessions.

## Centre (a.k.a. Center)

A physical Vidhigya branch. Spelled **centre** in DB tables (`centres`, `centre_staff`,
etc.). Public marketing pages (`CentersPage`, `CenterDetailPage`, `/centres`,
`/centres/:slug`) keep the American spelling in their filenames for historical reasons
but are unrelated to the portal — **do not delete these.**

- **Centre Admin** — a `centre_staff` row with no row in `role_assignments`. Has full
  access to everything `has_permission()` gates for centre scope.
- **Centre Staff** — any `centre_staff` row. Non-admin staff are gated by whichever
  centre-scope role (if any) is in `role_assignments` for that user.

## Unified Roles & Permissions

One shared system backs both the admin portal's custom roles and centre staff's custom
roles:

- **`roles`** — `id, scope ('admin'|'centre'), name, description, created_by`. Only
  **super_admin** may create/edit/delete roles (RLS-enforced), regardless of scope.
- **`role_permissions`** — `role_id, module, can_view/create/edit/delete/export`.
  Module keys come from `src/lib/adminModules.ts` (scope='admin') or
  `src/lib/centerModules.ts` (scope='centre').
- **`role_assignments`** — `user_id, role_id`. At most one per user.
  - **Admin-scope roles**: assigned by super_admin via `manage-admin`
    (`assign_custom_role`) or at login creation time.
  - **Centre-scope roles**: assigned by super_admin OR by the centre_admin of that
    user's centre (`is_centre_admin_of` check in RLS), via `role_assignments` or the
    `admin-create-center-user` edge function. Managed from `/admin/roles`.

**Full-access shortcut:** in both scopes, a user with *no* row in `role_assignments`
gets full access to their portal. Permission gating only kicks in once a role is
assigned.

**`has_permission(_user_id, _module, _action, _centre_id DEFAULT NULL)`** — the single
source of truth, security-definer. Bypasses for super_admin always; for admin with no
assignment (when `_centre_id` is NULL); for centre_admin (`centre_staff` with no
assignment, **at that specific `_centre_id`**). Otherwise looks up the assigned role's
`role_permissions` row. **RLS policies on every module-gated table call it, passing the
row's own centre_id** for centre-scoped tables. Client-side `useAdminPermissions()`
exists for nav-filtering/UX only; row-level centre ownership is RLS's job alone.

## Provisioning

- **Admin logins** — `manage-admin` edge function (`create`, `list`,
  `assign_custom_role`). Writes `role_assignments` directly (delete-then-insert).
- **Centre logins** — `admin-create-center-user`. Creates the auth user, upserts
  `centre_staff` (fires `grant_center_admin_role()` → adds `center_admin` to
  `user_roles`, clears stale `student` row), and upserts `role_assignments` if a
  centre-scope role was specified. Callable by admin/super_admin for any centre, or by
  that centre's own admin.

## Known dead / static / vestigial

- `app_role` enum still has unused `teacher`/`mentor` values (left deliberately).
- Live classes: student viewing (`/my-live-classes`, `/live-classes/:slug`) and admin
  management (`/admin/live-classes`) work; admin creates/hosts live classes.
- There is no `/centre/*` portal — `center_admin` lives inside `/admin/*`.

## Rebrand status (2026-12-22)

**Done:** no text, identifiers, assets or domains of the former brand remain in the repo
(frontend, edge functions, migrations, scripts, assets); palette, logo, favicon and
brand components are Vidhigya's; icons moved to `react-icons/lu`; About / leadership
pages show the Vidhigya founders (CMS rows override the static fallback); contact,
footer and centre list use the brochure addresses; the brand-specific offline-student
column was renamed to `is_offline_student`.

**Must be deployed together** (repo and live project are out of sync until then):
1. Apply migration `20261222100000_rebrand_vidhigya.sql` (renames the column and its
   dependent functions/policies, replaces inherited seed content in the live DB,
   moves synthetic CBT/student emails to the `vidhigya.local` domains).
2. Redeploy all edge functions (they now send `is_offline_student` and the new
   synthetic email domains).
3. Regenerate `src/integrations/supabase/types.ts` (`supabase gen types`) — it is
   also stale for other columns (≈33 pre-existing `tsc` errors).
4. Register Vidhigya's own SMS (DLT) templates and sender ID with the SMS provider —
   all 19 template texts in `supabase/functions/_shared/saakshi-sms.ts` (and the OTP text in
   `prpsms-send-otp`) changed, and the sender ID now comes from the `SAAKSHI_SENDER_ID` secret (provider: Saakshi bulk SMS, 2026-12-24).
   SMS will not deliver until the templates match the DLT-approved ones.

**Still to do (content/product, not yet started):**
- Academic model is still JEE/NEET: streams, PAN-India batch codes, exam patterns,
  subject colours (physics/chemistry/maths/bio), course catalogue, test-series names,
  landing page sections, BOOST scholarship-test copy, FAQs and course detail fallback
  data. Replace with Vidhigya verticals (CLAT, AILET, CLAT PG, IPMAT, CUET) from the
  brochure knowledge base.
- Live DB content (courses, toppers, testimonials, banners, gallery, blog, legal pages)
  should be reviewed by an admin after the migration; legal pages need Vidhigya's
  registered entity name (unknown — not in the brochures).
- Real photos/logos for leadership, centres, BOOST, course thumbnails and landing
  banners (the inherited branded artwork was deleted; generic illustrations remain).
- `PRIMARY_DOMAIN` (`src/lib/brand.ts`) is set to `https://www.vidhigya.com` — change
  it if the portal is served from a subdomain.
