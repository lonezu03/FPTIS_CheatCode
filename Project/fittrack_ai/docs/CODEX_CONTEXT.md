# FitTrack Current Project State

## Illustrated catalogs and workout templates (2026-12-26)

- Added 13 exercise seeds, 12 recipe portions and 16 foods. All 41 new items use
  bundled JPEGs under `backend/src/main/resources/static/api/media/catalog/v1/`.
  Seeders preserve existing rows and admin edits. These defaults supersede the
  older note about leaving all images for manual entry. [Sources and screenshots](CATALOG_CONTENT.md).
- New Fitness read endpoint `GET /api/workout-plans/templates` resolves stable
  seed keys and excludes incomplete plans for each user. Both plan editors open
  a new draft from one of four templates. Save uses the existing owner-scoped POST.
- Local checks with JDK 21 and H2 passed (287 backend tests, 4 skipped including
  Docker-dependent PostgreSQL and the performance probe). Web lint, 515 tests
  and build passed. Local Chromium smoke verified template preview, save, reload,
  search and images. Checked 336 nutrition fields and logging half a serving.
- Flutter 3.47.9 passed 84 tests. Analysis with `--no-fatal-infos` reports 104
  informational notices. Android APK build needs a full Android SDK on the build
  machine. No new migration.
- Render deployed `558fb3b9` from main. GitHub Actions run 51938447042 passed,
  including PostgreSQL gates and Docker build. Production health, readiness,
  liveness and database returned UP. All 41 public images matched local bytes.
  Templates returned 401 without credentials. Web ships via Vercel in the
  following client commit. Verify signed-in flows on a device before APK release.

## Reports, notifications and sign-in (2026-12-24, night)

- Planned workouts are reminded once within the hour before (`TrainingReminders`, external
  job "training", type `TRAINING_REMINDER`); moving the workout allows a new reminder.
- `/training-comparison` opens with the last four weeks against the four before; an empty
  period is never shown as a drop.
- The calendar list view also shows holidays and saved dates of its 90 days.
- Meal planning shows the week by day (page size 50, the server maximum); copying keeps
  the meals the target week already has.
- Shared expenses suggest the transfers that clear every balance (`lib/settle-up.ts`); the
  button only fills the settlement form, the other side still confirms.
- `components/charts/IntakeChart` (energy or protein per day against the target, one axis)
  replaces the unlabelled weekly charts and the triple-axis dashboard chart. Days that were
  not logged completely are left empty.
- The weekly report compares with the period of the same length right before; averages only
  when both periods have a complete day.
- The notification panel groups by day and can show unread only.
- `SessionBootstrap`: a visitor without a stored user sees the public pages at once instead
  of waiting for a cold server; a late refresh failure never removes a session that was
  just created by hand. `/login` redirects when already signed in.

## Medicines module (2026-12-24, night)

- `com.fittrack.medicine`, Flyway V53, `/api/medicines`, web `/medicines`, permission =
  health. A medicine has times ("HH:mm") and weekdays, or no times = "when needed".
- A dose has a row in `medicine_doses` only once it is recorded (TAKEN or SKIPPED).
  `stock_used` keeps what that dose took from the stock, so undo gives back exactly that.
- `schedule_since` moves when times, days or start date change. Doses before it never
  count as missed, in the list and in the 30-day figure.
- Reminders every minute through `next_run_at` (`MedicineReminders`, external job
  "medicines"), type `MEDICINE_REMINDER`, push category HEALTH. Recorded doses are skipped.
- The app never advises on doses; keep the "ask a doctor or pharmacist" line.
- Dates and times sent to the server come from `lib/vietnam-time.ts`.
- Mobile has no screen for this yet.

## Important dates module and admin pass (2026-12-24, evening)

- **Important dates** (`com.fittrack.importantdate`, Flyway V52, `/api/important-dates`,
  web `/important-dates`, permission = schedule): birthdays, memorial days, document
  expiry; solar or lunar; yearly, monthly or once. Day/month/year are stored as typed,
  the next occurrence is always computed (`ImportantDateOccurrences`).
  - Lunar calendar (UTC+7) exists twice with the same test days: `LunarCalendar.java`
    and `lib/lunar.ts`. Change both together. Day 30 of a 29-day month becomes 29; a
    yearly lunar date uses the regular month, not the leap one.
  - Reminders at 07:00 (`ImportantDateReminders`), also run by the external job; a mark
    missed while the host slept is sent up to two days later. Type
    `IMPORTANT_DATE_REMINDER`, push category SCHEDULE.
  - The calendar shows lunar days, holidays (`lib/holidays.ts`) and saved dates; the
    dashboard lists dates of the next seven days. Mobile has no screen for this yet.
- **Admin users:** `/api/admin/users/stats` counts every account; `/page?status=`
  filters ACTIVE, LOCKED, UNVERIFIED, ADMIN.
- **Admin announcements/playbooks:** sending and deleting ask first;
  `components/admin/RecipientPicker`. A recipient locked later may stay on a playbook.
- **Body chart** (`components/charts/BodyTrendChart`, `lib/body-trend.ts`): one
  measurement at a time on one axis, shared by the body page and the dashboard.
- **Schedule:** the event form opens on demand.

## Function and mobile UX pass (2026-12-24)

- **Forms on demand:** Foods, Exercises and Workout plans show the list first; the
  form opens from the header button, starts empty (no sample values) and closes after
  saving. Food energy and macros must be typed, 0 included. In the plan editor the rep
  range, rest, grouping and note sit under "Nâng cao"; an unchanged rep range follows
  the target reps.
- **`components/common/PageNav`** is the 0-based previous/next control for small
  lists; it renders nothing for a single page. Tables keep `DataPagination`.
- **Schedule:** events that cross midnight are returned while they are running
  (`ScheduleRepository`, `expandEvent`) and shown on each day (`lib/schedule-days.ts`).
- **Tracking:** `DELETE .../{id}/checkins/{date}` undoes a check-in (habits and goals).
- **Shared expenses:** invitation, answer, settlement request and its result create a
  `SHARED_EXPENSE` notification for the other side, opening `/finance/shared`.
- **Session refresh limit** is 300 per 5 min per address (was 30): every page load
  refreshes once, so an office behind one address was locked out.
- **Mobile:** stat cards use two columns, tabs and links are at least 40 px high, the
  page ends with room for the assistant button.

## Module review and speed pass (2026-12-24)

Every database round trip from Render to Aiven costs about 150 ms (different
regions), so the pass mostly turns per-row queries into batches or SQL sums.

- **Images:** catalog/lunch images live in `stored_images` (Flyway V50), rows keep
  only a reference; `/api/media/**` is cached by the Vercel CDN.
- **Finance:** month boundaries no longer double count, overdue recurring bills are
  listed, `due_day` (V51) keeps the 31st, archived wallets are excluded from the
  total balance. The external reminder job also runs finance and pantry reminders.
- **Schedule:** monthly/yearly repeats are counted from the first event (the 31st
  returns), every-N-weeks uses calendar weeks, no reminder more than 1 h after the
  start. Health reminders from an earlier day are skipped.
- **Lunch:** `LunchMapper.toOrderResponses`/`toMenuResponses` read ratings and
  reviews once per list; menu news goes only to active users with Lunch access.
- **Notification e-mail:** `notification/email` sends after commit on a background
  pool. Only `broadcastMenuAvailable` stays synchronous (it returns counts).
- **Signed-in user:** never `save()` the authentication principal; it is detached and
  can undo a newer admin change. Load it with `findByIdForUpdate` inside a
  transaction (profile, AI consent, weekly coach, Health Connect do).
- **Profile:** changing goal or activity level clears the coach's target overrides.
- **Body metrics:** only what was measured is saved; the server checks ranges.
- **Web:** `lib/image-file.ts` (`readImageFile`) is the only way to read a picked
  image (shrinks to 1600 px / 1 MB). `lib/stale-build.ts` reloads once when a page
  file disappeared after a deploy; `sw.js` never caches HTML as an asset and
  `vercel.json` answers 404 for missing `/assets/*`.
- **Workout:** PR toasts are grouped; plans with an archived exercise stay editable.
- No API path changed. A wrong current password on change-password is now 400.
- Not verified here: Flutter, push on a real device, admin pages on production.

## Six web improvements (2026-12-24)

- **Todo search:** `GET /api/todos/page?q=` (title, accent- and case-insensitive,
  max 100 chars; counters honour it). Search box on `/todos`; Ctrl+K also finds tasks.
- **Goals overview:** `/goals` (`GoalsPage`, `lib/goal-progress.ts`) reads the three
  existing goal APIs; tracking responses gained `latestValue`/`latestDay`.
- **Web push:** package `notification/push` (RFC 8291 + VAPID, JDK crypto only,
  allow-listed push hosts), Flyway V48, `src/pwa/push.ts`, `PushSettingsCard`, push
  handlers in `public/sw.js`. Every in-app notification is pushed after commit.
  Off until `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` are set (docs/OPERATIONS.md).
- **Reminder job:** `POST /api/internal/jobs/reminders` used to dispatch only health
  reminders, so with the internal scheduler off, Todo/Schedule/Journal reminders never
  fired. It now runs all four. Todo reminders over a day late are closed silently.
- **Theme:** `lib/theme.ts` (light default, dark, system) + `public/theme-init.js`
  (external because of the CSP). `src/dark-palette.css` remaps Tailwind shades per role
  (`--background-color-*`, `--text-color-*`…) under `.dark`; use `bg-card`, not
  `bg-white`, for surfaces. Printing always uses light.
- **On-demand loading:** guide and assistant download on first open via
  `lib/use-on-demand.ts` (toast on failure instead of an error boundary).
- Profile has a "Đổi mật khẩu" button.
- Not verified here: Flyway V48 on PostgreSQL (CI does), push on a real device,
  Flutter (untouched).

## User guide refresh (2026-12-24)

Web `UserGuideDialog` now covers the two-pane menu, Today sections, Ghi nhanh
(Alt+N), Ctrl+K, PWA install, Habits, Focus, workout/meal/transaction repeat,
CSV export, journal template, quote under the greeting, voluntary password
change and a new Âm nhạc module (shown to every account, new `music` visual).
Flutter `user_guide_sheet.dart` got the matching text plus an Âm nhạc module
(reuses the navigation visual; no enum change). Web text also covers the 2026-12-13 batch (Todo default "Chưa hoàn thành",
Focus link from a task, Schedule overlap warning, Kho bài hát Việt, music
repeat from history). Web lint, 420 tests and build pass. Flutter
analyze/test not run (no SDK on this workstation).

## Schedule and Todo integration (2026-12-13)

- Web event creation and editing now warns about overlapping active Schedule
  events, open or in-progress Todos, and planned workouts. Completed plan items,
  disabled events, and the event being edited are excluded. Warnings identify
  each source type and saving remains available.
- Flutter's unified calendar now lets users complete an open or in-progress Todo
  from its calendar row and labels carried-forward items with their original
  date. Completion uses the existing Todo API and refreshes the planner data.
- No API, database, or storage contract changed.
- Changed files: `frontend/fittrack-frontend/src/` (event conflict warning and
  focused tests), `mobile/fittrack_mobile/lib/features/planner/planner_screen.dart`
  (calendar Todo actions and carry-forward date label).
- Verification: focused conflict tests passed (3 tests); web lint, all 53 web
  test files (420 tests), and production build passed. Flutter analysis with
  `--no-pub --no-fatal-infos` and the Flutter test suite passed. Analysis still
  reports informational lint notices. No physical-device smoke test or
  deployment was performed.

## Vietnamese song reference catalog (2026-12-13)

- Web guitar and flute pages now share a searchable directory of 38 Vietnamese
  titles (29 with chord sources, 12 with score sources; overlap allowed).
  Filter by genre/source and paginate; search accepts Vietnamese without accents.
- Entries link to external chord and score pages, with no copied lyrics or
  arrangements. External score links are not C5 flute transcriptions; the existing
  in-app flute exercises remain available. No API or mobile changes.

## Web daily-use improvements — phase 1 (2026-12-13)

- Music: daily shortcuts and repeat from history prefill an editable log,
  confirm before discarding edits, and never save implicitly. History and CSV
  share instrument/date filters; exact exercise filtering needs backend support.
- Todo: compatible saved filters/reset, Today groups within the server page,
  inline ordered checklists, and links from active tasks to Focus.
- Focus: verifies the linked task, prioritizes any active session, loads active
  tasks before pagination, and has focus/break time presets. Starting and
  finishing remain explicit; finishing does not complete the Todo.
- Journal: verify PIN status before reading the workspace, retry on status
  failure, resume permitted drafts and append prompts without replacing text.
  Quotes: tag shortcuts, focused reading and clipboard fallback preserve rotation.
- Scope is web only; no deploy, schema or API contract changes. Follow up with
  device checks and scope phase 2 (server-side search, saved views, journal restore).
- Verification: web lint/build passed; 25 focused Vitest tests passed, including
  isolated reruns of two outside-scope tests that timed out in the parallel full
  suite. Three Music browser smoke tests passed, including the 360px draft guard.

## Web functional follow-up (2026-12-13)

- Replacing a receipt on web clears the previous preview before reading the
  replacement; zero-byte images are rejected and analysis still requires an
  explicit click. Added a receipt replacement regression and aligned nutrition
  tests with the preview → analyze → draft → save workflow.
- Feature-gated routes explain denied access without mounting their content;
  admin bypass is unchanged. Added accessible descriptions to live workout and
  journal dialogs. No responsive refactor or deployment in this pass.

## AnCai PT Xingchi model (2026-12-13)

- The backend defaults to `gpt-6.3-astra` for chat when
  `ASSISTANT_PROVIDER=xingchi`. An explicit `XINGCHI_MODEL` still overrides it.
- `GeminiChatClientTest` passed both tests on JDK 21. The isolated Codex CLI
  smoke prompt received `OK` from Xingchi using `gpt-6.3-astra`.
- For Render, deploy the updated backend and update or remove any existing
  `XINGCHI_MODEL` override. Keep `XINGCHI_API_KEY` server-side. Verify a chat
  reply and an action proposal with a staging test account before production.

## Android 1.3.1+13 (2026-12-13)

- Rebuilt Android release APK with the latest Xingchi consent, receipt capture,
  active Todo default and flute diagram updates. Output:
  `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`.
- Verified APK metadata: AnCai 1.3.1, versionCode 13, 73,571,589 bytes.
  Build script verified the Android notification drawable. No device install
  or backend deploy was performed; Xingchi and new exercises depend on backend.

## 2026-12-13: Xingchi chat, capture UX and active Todo view

- Chat supports optional `ASSISTANT_PROVIDER=xingchi` via Responses API;
  set `XINGCHI_API_KEY` server-side and optionally `XINGCHI_MODEL`. Gemini
  remains the default and still handles photo recognition and journal text.
  Confirm chatbot text and proposed actions on staging with a test account
  before enabling Xingchi in production; local CLI smoke is not backend E2E.
  Web/mobile explicitly confirm each Xingchi send; older clients cannot send
  chats when this provider is active without the new consent field.
- Browser meal and receipt images now preview before sending with separate
  capture/file inputs; Android receipt capture resizes photos.
  Existing result-review and explicit save flows remain.
- Shared exercise catalog adds eight gym entries through its existing
  idempotent startup seeder. Web/mobile flute diagrams clarify open/closed holes.
- Todo adds `ACTIVE` (OPEN + IN_PROGRESS, any date); web defaults to this
  when no filter preference exists, and mobile defaults to it on entry.
  Deploy the backend with ACTIVE support before deploying the web.
- Verification: web build and 83 Flutter tests passed on an intermediate patch;
  Maven blocked by invalid JAVA_HOME (PATH exposes only Java 17). Re-run backend
  tests with JDK 21 and do a physical-device camera check before release.

## Journal template and dashboard quote (2026-12-02)

New freeform entries on web and Flutter start with four editable Vietnamese
headings for gratitude, joy, discomfort and improvement. Existing entries and
prompt answers keep their previous flow. The daily quote moved below the greeting
on both dashboards and retains existing permission and menu checks.

## Android music review fixes (2026-11-28, not yet built)

- Native audio now stops in `MainActivity.onStop` instead of `onPause`; a
  notification shade or call overlay no longer kills the tuner while Dart still
  shows "Đang nghe". The Dart pitch subscription also resets on `onDone`.
- Long-tone measurement tolerates a 400 ms waver before resetting the held time.
  The BPM slider restarts the metronome on release only. The practice timer
  dialog is not dismissible by tapping outside and vibrates/alerts at zero.
  Summary rows show weekday labels (`musicDayLabel`).
- More search matches everyday aliases (e.g. "dan guitar" → Âm nhạc,
  "deadline" → Lịch & việc) without exposing hidden modules.
- Written on a workstation without Flutter: run `flutter analyze` and
  `flutter test` (new cases in `mobile_menu_test.dart`, `music_screen_test.dart`)
  and rebuild the APK on the Flutter workstation before release.

## Android 1.3.0+12: Music and recent web interaction updates (2026-11-28)

- More → Âm nhạc opens the new Flutter module for authenticated accounts. It
  shares `/api/music` (V47) with web and keeps the existing 13-key server menu
  contract. Includes guitar/C5 flute routines, step timers, practice logging,
  summaries, filtered history, deletion and CSV export. Android native audio
  provides metronome/reference notes and on-device pitch detection with explicit
  microphone permission. No microphone audio is sent to the API.
- More searches available modules without requiring Vietnamese accents. Profile
  supports voluntary password change. Repeating a financial transaction, a
  workout or a previous-day meal opens a new form for review before writing.
  CSV is also available for currently displayed transactions, the selected
  diary day and body measurements. Browser PWA, web-only quick-add and the
  independent web Today sections were not ported in this batch.
- Backend and migrations are unchanged. Deploy the backend containing V47 for
  live music history/summary. Smoke on Android: mic grant/deny and backgrounding,
  tuner and metronome, create/delete practice entry, and CSV save dialog.
- Flutter verification passed 82 tests across the full run and a focused rerun
  of `training_parity_test.dart` after fixing its Finder. On this workstation the
  stale Vulkan test bundle was regenerated with `--no-enable-impeller`.
  `flutter analyze --no-pub --no-fatal-infos` passed with informational lints.
- Release APK built locally at `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`
  (73,571,589 bytes). APK metadata confirms AnCai 1.3.0, versionCode 12, and
  RECORD_AUDIO. The build script verified the notification drawable. Native
  mic/audio and install-upgrade were not tested on a physical device.

## Latest handoff: web "không tìm thấy chức năng" fixes (2026-11-26)

- `searchNav`/new `searchAll` in `src/lib/navigation.ts`: normalization strips accents,
  đ/Đ, punctuation, extra spaces; tiers = exact words → without filler words
  ("xem", "mở trang", "quản lý"…) → typo tolerance (edit distance 1–2) → partial match
  for long queries; word-prefix and joined words ("datcom"). Keywords rewritten
  (most characteristic first; order breaks ties).
- `navCommands` (Đăng xuất, Đổi mật khẩu → /change-password, Hướng dẫn sử dụng,
  Thông báo qua email → /profile) appear in the menu panel search and Ctrl+K
  (`CommandPalette` prop `onCommand`, wired in AppLayout). ChangePasswordPage now
  has a voluntary mode (title "Đổi mật khẩu", "Quay lại hồ sơ").
- Unknown URLs inside the app render `pages/NotFoundPage.tsx` (keeps the menu,
  suggests pages from the URL, search box) instead of silently redirecting.
  AdminRoute sends non-admins to /dashboard (was /lunch).
- Tests: `src/lib/navigation-search-cases.ts` (137 queries) + route registration
  tests in `navigation.test.ts` (reads AppRoutes.tsx `?raw`).

## Branch integration handoff (2026-11-19)

Fetched origin and fast-forwarded local main from 030c28fd to 7b4e8ede, including
origin/fix/web-session-refresh. HOME was already an ancestor. Fixed a cascade
syntax error in mobile test/session_refresh_test.dart discovered after the merge.
Web lint, build and 83 tests passed; backend Maven tests passed 220 with 3 skips
(PostgreSQL/Docker and optional probe not fully verified); Flutter 77 tests passed.
Flutter analyze found 94 info-level notices and exits 1 with default settings;
`flutter analyze --no-fatal-infos` passes. No APK build, push or deployment.
Local main is ahead of origin/main; preserve the untracked rental-management folder.
## Latest handoff: backend music practice module (2026-11-26)

- New package `com.fittrack.music` (guitar + sáo C5 practice log), open to every
  authenticated user, owner-scoped, no feature flag. Flyway `V47__music_practice_sessions.sql`.
- `POST /api/music/sessions` (201), `GET /api/music/sessions?from&to&instrument&page&size`
  (practicedOn desc, createdAt desc), `DELETE /api/music/sessions/{id}` (204/404),
  `GET /api/music/summary` (streak, today/week minutes, 7-day weekByDay, totals,
  sessionsCount, bestBpmByExercise per exerciseKey+instrument) via 4 aggregate queries.
- Backend tests 227 (3 skipped: PostgreSQL/Docker + probe); V47 not yet run on PostgreSQL.
## Latest handoff: web module "Âm nhạc" (2026-11-26)

- New nav group `music` (no feature flag): /music (daily 15/20-min routine with
  per-step timers, quick log, streak, 7-day bars, best BPM, recent sessions with
  delete), /music/guitar (SVG chord library C G D A E Am Em Dm F-small E7 A7 D7,
  spider/finger independence, one-minute changes saved as
  `guitar-one-minute-<a>-<b>`, strumming patterns synced to the metronome, tuner,
  tips), /music/flute (sáo Đô 6-hole fingering SVG, long tones, scale, note
  reading checked by mic, easy songs, pitch check), /music/tools.
- Code: `src/api/music.api.ts`, `src/features/music/*` (pure logic + Vitest:
  music-theory, pitch-detection (MPM/NSDF), guitar-data, flute-data, routines,
  metronome-engine (Web Audio lookahead), music-utils), pages `Music*Page.tsx`.
  Tabs use `?tab=`; metronome/mic stop on unmount and the mic stops when hidden.
- One-minute counts < 20 are saved with bpm null (API min 20) and the count in note.
- Long-tone targets are per-browser localStorage (`ancai-music-long-tone-targets`).
- `Permissions-Policy` now `microphone=(self)` in frontend/vercel.json,
  frontend/fittrack-frontend/vercel.json and frontend/nginx.conf.
- Smoke e2e: `e2e/smoke/music.smoke.ts`; mock API has /api/music endpoints.
Verification: tsc, eslint, vitest 46 files/236 tests, smoke e2e 8/8. Not committed.

## Latest handoff: web large-page split + loading states (2026-11-26)

- FinancePage (1.454→180 lines) → `src/features/finance/*`; AdminLunchPage
  (1.484→216) → `src/features/admin-lunch/*`; WorkoutPage (1.024→8) →
  `src/features/workout/*`; LunchPage (1.113→169) → `src/features/lunch/*`.
  Routes, query keys, API calls, texts and URL params unchanged; pure helpers in
  `*-utils.ts` with unit tests. Workout intelligence/preferences now use
  TanStack Query (new keys `workout-intelligence`, `exercise-preferences`).
- PersonalTracking and SavingsGoals history moved to TanStack Query; Journal
  invalidates recent/on-this-day after writes.
- Every other page got shaped skeletons, ErrorState with retry and EmptyState
  with a "create first" action (common components extended, backward compatible).
- Known gap: WeeklyReport recommendations show a skeleton forever if that query
  fails (no retry yet). AdminLunch confirm dialogs kept as custom dialogs because
  they stay open while the request runs.
Verification: tsc, eslint, vitest 39 files/164 tests (one unidentified flaky
failure on the first run, two clean reruns), smoke e2e 6/6.

## Latest handoff: web navigation + UX batch (2026-11-25)

- Navigation: `components/layout/TwoPaneNav.tsx` replaces `SidebarNav` (deleted): a
  light icon rail of module groups (avatar, help, logout) plus a panel with the
  group title, settings link, search and the group's pages (pins kept). Picking a
  rail group only switches the panel. Same component inside the mobile sheet.
  ModuleTabs now only show below `lg`.
- Ctrl+K (`CommandPalette.tsx`) also searches records the user can open:
  transactions (`q`), journal entries (`q`), foods and exercises (`keyword`);
  results link to `/finance?q=&month=`, `/journal?q=`, `/foods?q=`,
  `/exercises?q=` and those pages now read `?q=` on mount.
- `ConfirmDialog.tsx` (`ConfirmProvider` in main.tsx, `useConfirm()`) replaced
  every `window.confirm`; Todo "done" toast has Hoàn tác (checks `updatedAt`;
  not offered for recurring todos because the backend already created the next one).
- Dashboard is now "Hôm nay": independent sections (todos, habits, meals,
  workout, spending) in `components/dashboard/*`, each wrapped in
  `SectionBoundary` so one bad response cannot blank the page.
- Global "Ghi nhanh" (`components/quickadd`, Alt+N) in the header: todo, meal,
  transaction, weight, journal.
- Removed the global top loading bar for reads; the save overlay (incl. the
  owner's "Đợ 1 chúc" text) is unchanged.
- PWA: `public/manifest.webmanifest`, `public/pwa/*` icons, `public/sw.js`
  (never touches `/api`, network-first navigation, caches only `/assets/*`),
  registered in production builds via `src/pwa/register-sw.ts`.
- Smoke e2e: `npx playwright test --config playwright.smoke.config.ts`
  (builds to %TEMP%, mocked API, Edge fallback).
Verification: tsc, eslint, vitest 32 files/100 tests, smoke e2e 6/6. Not done
yet: dark mode, skeleton/empty-state sweep of other pages, repeat-last actions,
unified goals, CSV export, splitting large pages, TanStack Query migration,
accessibility sweep. Not committed.

## Latest handoff: API query performance (2026-11-19)

Slow modules were N+1 queries: lazy collections (todo subtasks/reminders, journal
tags/images, quote tags, meal-log items, workout sets) loaded one row at a time,
and achievements walked streaks day by day (1–2 queries per day). Every query is
a round trip to the remote PostgreSQL, so lists got slower as data grew.
Fixes: `hibernate.default_batch_fetch_size` = 64 (env `JPA_BATCH_FETCH_SIZE`) in
application.yml; `AchievementService` loads 60-day windows instead of per-day
queries. `GlobalExceptionHandler` now returns 400 for missing/invalid request
params, 404 for unknown paths and 405 for wrong methods (were 500, which the new
mobile client would retry as transient).
Probe: `src/test/java/com/fittrack/perf/ApiQueryProbeTest.java` (disabled unless
`-Dperf.probe=true`) seeds data twice and records SQL count per GET endpoint to
`target/api-query-probe.tsv`. Before → after (H2, statements per request):
/api/todos 82→4, /api/journal/entries 44→6, /api/todos/page 38→10, /api/quotes
23→4, meal-logs 23→3–4, achievements 21→8, workout sessions/history 18→4. Max
across ~100 GET endpoints is now 10 and no endpoint grows with data size.
Backend suite: 220 tests, 0 failures, 3 skipped. Not verified on PostgreSQL or
production; Render cold start is unaffected.

## Latest handoff: Android session/menu loss (2026-11-19)

Same symptom on the Flutter app: `ApiClient` called `onUnauthorized` (logout) on
ANY refresh failure, and `restore()` cleared the session on 429. Worse, the
WorkManager notification task (separate isolate, every 15 min) rotates the
single-use refresh token in secure storage while the foreground app keeps the old
one in memory, so the next foreground refresh got 401 and logged out.
`ApiClient.refreshSession()` now: shares one in-flight refresh, adopts a newer
refresh token from storage before calling (`readStoredRefreshToken`, set by
`AuthSession` and the background worker) and once more after a 401, retries
transient failures twice (1 s, 3 s; Retry-After for 429 capped 10 s) and throws
`SessionRefreshException(sessionInvalid)`. Only 400/401/403 log out; transient
failures surface on the current request and keep the session. A 401 whose token
was already replaced by a concurrent refresh is retried without refreshing.
`MobileMenuController` retries `/mobile-menu` on transient errors (2 s, 5 s) and
caches the last good menu in secure storage (`fittrack_mobile_menu`), so the
bottom bar no longer collapses to "Cá nhân/Thêm" when the server is cold.
Tests: `test/session_refresh_test.dart`. Backend unchanged.

## Latest handoff: web menu/session lost intermittently (2026-11-18)

Symptom: opening a module sometimes blanked the menu and bounced to /login.
Cause (reproduced with mocked API): access JWT lives 15 min; the first request
after expiry triggers `/auth/refresh`, and ANY refresh failure (Render cold-start
5xx, network, 429 from the 30/5 min per-IP refresh limit, or two tabs racing the
single-use rotated cookie) called `logout()`. New `src/api/session-refresh.ts`
is the only refresh path (bootstrap + 401 interceptor): Web Locks serialise
refreshes across tabs, one in-flight refresh per tab, 2 retries (1 s, 3 s,
Retry-After for 429 capped 10 s), and only 400/401/403 end the session. Transient
failures keep the session and show a toast; at startup with a stored user a
"Chưa kết nối được máy chủ" screen offers retry or re-login. Backend unchanged;
the refresh rate limit (30 per 5 min per client IP) may still be tight for one
office NAT. The "Đợ 1 chúc" text in ApiActivityOverlay is intentional (owner's
personal mark) — do not change it.
Verification: lint, vitest 30 files/83 tests (new session-refresh.test.ts), build;
headless Edge: 503/429 refresh keeps /todos with menu, real 401 goes to /login,
two tabs refresh serially and both stay signed in, startup retry screen works.

## Latest handoff: web navigation UX (2026-11-08)

The web sidebar listed ~35 modules flat in 4 groups. Navigation config moved to
`src/lib/navigation.ts` (9 groups: Hằng ngày, Công việc & thời gian, Luyện tập,
Dinh dưỡng, Sức khỏe & cơ thể, Tài chính, Tinh thần, Cá nhân, Quản trị; distinct
icons; search keywords). Visibility rules are unchanged (feature flags, admin,
purchase prices = health+finance, monthly report / template sharing special
rules) and remain UI-only; backend authorization is untouched.
New `components/layout/`: `SidebarNav` (accent-insensitive filter, Enter opens
first match; collapsible groups where only the current module auto-expands;
up to 8 pins), `CommandPalette` (Ctrl/⌘+K, also header search button) and
`ModuleTabs` (sibling pages above content for grouped modules). Pins and opened
groups are browser-only per account (`fittrack:nav:<userId>`), never synced or
used for access. Header title is now a breadcrumb `<p>` so each page has one h1.
Pages Personal tracking, Savings, Shared expenses, Template sharing, Training
comparison, Focus and Monthly report no longer nest `<main>` or add extra padding,
and use `PageHeader`. `index.css` styles only class-less `button/select/input/
textarea` inside `main` with the shared control look.
No API, mobile or backend change. Verification: lint clean, vitest 29 files/76
tests (new `lib/navigation.test.ts`), build OK; headless Edge against `vite
preview` with mocked `/api` checked search, Enter, pins persisting, palette,
module tabs, mobile sheet close and no horizontal scroll at 390px. Pages needing
richer API data were not visually reviewed with realistic data.

## Latest handoff: persistent rate limiting (2026-11-05)

Auth (register/login/refresh/OTP) and assistant/AI-image limits previously used
per-process `ConcurrentHashMap`s, so Render sleep/restart reset brute-force
counters and multiple instances did not share them. New
`common/ratelimit/RateLimitStore` keeps fixed-window counters in PostgreSQL table
`rate_limit_buckets` (Flyway V46). Each hit commits in its own REQUIRES_NEW
transaction, so failed logins still count; concurrent first hits retry on the
duplicate key. Expired rows are deleted every 200 new buckets per process (no
scheduler dependency). Keys are namespaced `auth:` / `assistant:`. Behaviour
change: assistant limit is now a fixed 1-minute window instead of a sliding log,
allowing at most 2x the per-minute limit across a window boundary. A database
outage now fails these endpoints closed. Postgres migration tests now expect V46.

Verification: full backend suite 219 tests, 0 failures, 2 PostgreSQL skips
(Docker unavailable locally; compiled/ran with JDK 25 targeting release 21).
Next: confirm CI PostgreSQL gates pass for V46, then deploy backend; no web or
mobile change needed.

## Separate local rental-management project (2026-11-01)

Moved out of this repository on 2026-11-05 to
`D:\work\code\FPTIS_CheatCode_ngoai_repo\rental-management` so the repo holds
only FitTrack; relative paths below refer to that folder.

Latest rental work: added local OWNER/STAFF/TENANT accounts, cookie sessions,
per-property staff grants and owner/tenant API scoping. The first owner claims
unowned legacy records at bootstrap. Added invoice-linked payment requests, QR
settings, transactionally approved/rejected payments, per-component payments
(except discounted invoices), per-recipient in-app notifications and hourly
deduplicated reminders while the server runs. React includes role-specific UI.
Payment amounts with no component remain unallocated. Node tests include auth,
business flows, cross-owner/detail access, staff/tenant permissions, CSRF and
push sender; Vite build passed. A separate Flutter tenant app and optional FCM
client/server integration were added; Firebase credentials and physical-device
delivery remain unverified. Flutter analyze and its single test passed. Chromium
mobile checks covered bootstrap, tenant component payment, owner approval and
staff navigation with setup data partly seeded via API. Proof uploads, complete financial audit/void/refunds
and production deployment/security remain unfinished. `npm audit` reports six
moderate transitive Firebase vulnerabilities despite `npm audit fix`. Rate
limiting is per-process; no hosting or migration to PostgreSQL performed.
See rental-management/README.md for local setup and further limitations.

User requested a new rental-management project and delegated agent work. It lives
under `rental-management/`, separate from the existing FitTrack applications.
React and Vite provide the Vietnamese UI; Node 23 and built-in SQLite provide the
API for properties, rooms, tenants, contracts, readings, invoices and payments.
Run `npm install` then `npm start` from that directory; the database is ignored
under `data/`. Vite development uses `npm run dev:api` and `npm run dev` in
separate terminals. The API requires readings
before invoicing, protects payment history, and rejects overlapping rental periods.
`npm test` and `npm run build` passed after migration to React. Independent
Chromium testing at 390x844 completed the property-to-partial-payment flow with
temporary data, including missing-reading validation. Desktop and edit/delete
flows were not checked in the browser.
The app binds to localhost and lacks complete audit and payment reversal; it is
not ready for shared or internet deployment.
See its README and `docs/YEU_CAU_THIET_KE.md`; next confirm business assumptions,
confirm other screen sizes and complete the security review and financial audit before use
by multiple users. Preserve all unrelated FitTrack changes in the dirty worktree.

Last updated: 2026-10-31

## Latest verification: duplicate mobile headers

The existing uncommitted MoreScreen fix already removes the duplicate outer header
for the self-contained extension screens, including comparison, habits, savings
and shared expenses. Added separate widget coverage for each of these four screens;
mobile_menu_test.dart passed 15/15 on 2026-10-31. No app source or backend changes
were needed in this verification. The release APK built 2026-10-29 22:49 already
contains the fix and retains version 1.2.5+11; no new APK was built in this session.
Device installation and display were not verified.

## Current handoff: mobile focus loading and duplicate headers

User supplied five screenshots in E:/Dowload/app (ZIP contains the same images):
Focus and Shared Expenses were loading; comparison, habits, savings and shared
expenses showed duplicate app bars. Screenshots contain no request ID or backend
stack trace, so the precise production API/DB cause remains unconfirmed.

Mobile changes: Focus loads active session, history and Todos independently and
coalesces reads; only confirmed active state permits a new session. Successful
mutations immediately use the server response; uncertain timeout/HTTP 408/5xx
retains the same operation ID, blocks unrelated writes and offers retry. Shared
Expenses loads sections independently, cancels stale/timed-out requests, clears
previous group data and disables group actions if the new detail fails. ApiClient
GET accepts an optional cancellation token, including safe cancellation while a
shared auth refresh is in progress. MoreScreen avoids nested app bars on screens
that own their Scaffold and retains live menu/permission guards.

Tests cover slow/failed optional reads, uncertain retries, stale group detail,
cancel during auth refresh and mobile navigation. Full Flutter suite passed 62
tests; scoped Dart analysis returned no errors/warnings, with informational lints.
Release APK built successfully 2026-10-29 22:49, 72,719,329 bytes at
mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk; build script
verified the notification icon. Physical-device testing was not performed. No
backend/deployment/database change. If timeout persists after installing the new
APK, collect exact endpoint, X-Request-Id, time and Render logs rather than guessing.

## Current task: mobile parity for eight web features and Android build

User requested mobile updates and a new APK. Implemented Flutter screens for pantry
and expiry, purchase prices/weekly cost, training comparison, shared expenses,
focus timer, habit heatmap and monthly report/PDF; live substitution preserves
completed sets, original exercise and replacement kind and resets replacement
weight. Added navigation using existing global menu visibility and owner permissions;
purchase prices require both health and finance. Monthly PDF uses local Noto Sans
and printing packages and rechecks current permissions. No Lunch changes or deploy.

Independent review fixes: changed exercise keeps completed sets; shared expense
preview ignores stale responses after edits; pantry pending operation IDs persist
in owner-scoped secure storage for retry after timeout/restart; focus resets a
removed todo selection and ignores stale reads; report locks filters while loading
or exporting and rechecks permissions. Focus notification is opt-in and applies
only while its screen is running; no closed-app delivery guarantee. Focus history
currently shows the first 15 sessions of the current month and todo selection the
first 50 returned tasks. Pantry pending retry data remains secure and account-scoped.

Flutter full suite passed 53 tests after the final pantry-key, preview-race and
dialog-lifecycle fixes. Scoped Dart analysis of pantry/prices and focus/report
had no errors or warnings, with informational lints. Release build succeeded using
JDK 21 on 2026-10-29; build script verified the notification icon. APK:
mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk (72,686,561
bytes, version 1.2.5+11, current debug signing configuration for internal testing).
Backend migrations V42–V45 must be tested on PostgreSQL staging and deployed
before testing the new screens against production. Physical Android, notification
permission and PDF print/save have not been verified. No deployment was performed.

## Current handoff: 8 backend/web features implemented; deployment checks remain

User approved docs/WEB_FEATURE_EXPANSION_PLAN.md. Implemented pantry/expiry,
training comparison, safe live substitution, purchase prices/weekly meal costs,
shared expenses, habit heatmap/streak, focus timer and monthly report with browser
print/save PDF. Usage, routes, limitations and staging checklist are documented in
docs/WEB_FEATURE_EXPANSION_RELEASE.md. Do not redo the completed implementation.
Scope: backend + web only. No Lunch/mobile edits, APK, push, deployment or production
database writes. This does not claim mobile parity for these eight features.

Changed backend modules: nutrition/pantry, nutrition/purchaseprices, finance/shared,
focus, personalreport, personaltracking and workout; new Flyway migrations V42–V45.
Web adds six pages/API clients, habit heatmap and substitution helper, integrating
them into routes, navigation, PersonalTrackingPage and WorkoutPage. Existing
alternatives and habit check-ins are reused. API permissions remain server-side and
owner-scoped; purchase prices require both health and finance permissions.

Important decisions/review fixes:
- Pantry operations are versioned/idempotent and cannot create negative stock.
  Pantry/price actions never silently post intake or private Finance transactions.
- Training comparisons use actual completed working sets, never infer historical
  plan attribution. Manual substitution retains provenance without claiming muscle
  equivalence; recommended alternatives retain the stricter eligibility rules.
- Shared expenses require invitation consent and counterparty settlement approval.
  Former accepted members retain group history/settlement access (disclosed in UI).
  Audit responses hide invitee email from non-owners; null splits are rejected.
- Habit schedule changes apply from max(start date, tomorrow); legacy unverified
  days stay UNKNOWN and are not counted as missed. Archive cuts off future days.
- Focus has one active session per owner, server elapsed time, version checks and
  idempotent actions. It never completes Todos automatically. Browser notification
  support is optional; background/closed-browser delivery is not guaranteed.
- Monthly reports read selected permitted sources only. Unlogged/partial nutrition
  is not zero, currencies are separate, and Journal content is excluded. Account
  currency cannot change after transaction history exists; historical currency
  relabeling before this guard cannot be reconstructed automatically.

Verification after independent QA/code review fixes: full JDK21 Maven suite
214 tests, zero failures/errors, 2 PostgreSQL/Docker skips; web ESLint and production
build passed; Vitest 28 files/66 tests passed; Playwright 2 responsive/permission
tests passed at 320/390 px; git diff --check clean. Vitest used one worker to avoid
local resource contention. Docker engine is unavailable, so real PostgreSQL Flyway
and Hibernate validation have NOT been verified. No physical-device or production
notification delivery was tested. Pantry expiry reminders need the server awake
at their scheduled 08:00 Vietnam time.

Exact next steps: enable Docker or use a disposable staging PostgreSQL; run the
PostgreSQL migration/context tests and validate upgrade V41→V45 with ddl-auto=validate.
Then deploy backend before web and follow the release document's staging smoke
checks (permissions/ownership, concurrent/retried writes, settlement confirmation,
unknown nutrition and multi-currency reports). Do not build/update mobile unless
the user requests a coordinated follow-up.

## Prior expansion baseline now present

Commit 5284d330 (20261027-lan1) contains the prior 10-feature backend/web/Flutter
expansion, migrations V36–V41. The old pending-plan header was stale: do not redo
that implementation. Scope/usage/release checklist: docs/FEATURE_EXPANSION_PLAN.md
and docs/FEATURE_EXPANSION_RELEASE.md. Includes cycles, grouped workouts, linked
calendar snapshots, weekly meals/groceries, phased goals, habits, recovery,
virtual savings and selected-account template copies. Independent QA/code review
findings were addressed (HTTP 4xx mapping, bounds, empty workout completion,
phase-only goal versioning, mobile menu routing/permissions and sharing races).

Last observed verification from preceding work: full JDK21 suite 179 tests,
zero failures/errors, 2 Docker/PostgreSQL skips; after goal version fix, focused
8 backend tests passed. Web lint/build and 52 tests passed. Last full Flutter
run had 41 passed / 1 failed: newly added goal-navigation test tapped offscreen;
after fixing scroll/layout settling, all 10 mobile-menu tests passed separately.
Full Flutter suite should be rerun before release; analyze had no errors/warnings
but existing info lints. No production/Flyway validation or physical device run,
APK build, push or deploy was performed by this expansion workflow. Docker engine
was unavailable. Deployment status cannot be inferred from the local commit.

## Latest fix: app exercise-library menu visibility (2026-10-27)

User reported exercise library remained visible after hiding it globally.
MoreScreen now subscribes directly to MobileMenuController instead of relying on
AppShell to rebuild it. CatalogScreen also observes the controller itself and
requires visibility plus current account permission before rendering management;
an already-open library switches to a hidden-module message, including ADMIN.
The same shared guard covers food library. No API/DB/permission changes.
CatalogBrowser used as an exercise picker remains available inside permitted
workouts/plans: hiding library management is not revoking training permission.

New regression tests cover live More-menu removal, hiding an open ADMIN library,
and keeping the workout picker functional. Updated the catalog UI fixture to
provide real fitness permission and loaded menu configuration rather than bypass
the new screen guard. Full Flutter suite: 33 tests passed; scoped analyze passed
with no issues. Release APK rebuilt successfully (62.6 MB), notification icon
package check passed. Output: mobile/fittrack_mobile/build/app/outputs/flutter-apk/
app-release.apk (same version 1.2.5+11, existing signing configuration). No device
installation/launch verified. No production changes or backend deploy needed for
this client-only fix; users must install the rebuilt APK.

## Latest build: Android release APK (2026-10-26)

Built latest Flutter source using tool/build_android.ps1 -Mode release with its
configured API URL. Initial build failed because inherited JAVA_HOME contained
an invalid literal path; rerun succeeded with process-only JAVA_HOME set to the
installed JDK21. No persistent environment change or dependency upgrade.
Output: mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk,
62.6 MB as reported by Flutter; version remains 1.2.5+11. Build script verified
the packaged ic_stat_fittrack notification drawable. Current Android release
configuration still uses the existing debug signing key for internal testing.
No install/device launch, backend deploy or production DB migration performed.
Deploy compatible backend/Flyway V32–V35 before testing this APK; otherwise the
new menu endpoint will be unavailable. Gradle emitted nonfatal plugin/SDK-tool
compatibility warnings. Prior source verification and release smoke steps below.

## Latest handoff: Flutter catalog/training parity and global app menu (2026-10-26)

User approved splitting the latest web/backend upgrades into Flutter work and
added global ADMIN-controlled module order/visibility, including ADMIN accounts.
Two workers implemented training and catalogs; main integrated nutrition/menu,
review fixes and verification. Agents exhausted their usage limit before final
independent QA; main finished the remaining work and tests. No push, deployment,
production DB write, APK build or Lunch business-code change performed.

Mobile changes:

- New workout_plans_screen.dart: paged CRUD, duplicate plan/day, reorder, multiple
  exercise selection, prescriptions/rest/rep-range/coaching notes, version-aware
  writes and explicit owner-scoped draft save/restore. Start opens unsaved live
  workout; no generate endpoint or history write until completion.
- Fitness history is paged/date/exercise-filtered; complete historical editing
  calls /workouts/sessions/{id}/details, retains archived IDs and per-set rest.
  Working volume excludes warmup and unfinished sets. Live editor supports the
  new picker, images/descriptions and explicit-save drafts (not autosave).
- New features/catalog/: paged search/facets/detail/image, food micros/source/
  coverage/portion detail, ADMIN CRUD/archive/restore, USER suggestions/mine.
  ADMIN import/export/templates/errors/history uses shared ApiClient/Dio, native
  file-picker and paste, mapping/ignore, preview/actions/clears and two-stage
  confirmation. No new dependencies. CatalogImage handles URL/relative/data media.
- Nutrition diary now loads paged/debounced search rather than all foods, retains
  selected IDs, resolves current foods explicitly for edit/copy, displays historical
  snapshots including unknown micros and warns before recalculating old meals.
  Unit choices prevent gram/ml inference; liquid photo estimates use 1 serving
  with warning until reviewed. Failed saves preserve the open form.
- Shared secure ModuleDraftStore: 7-day owner-scoped non-journal drafts, explicit
  restore, logout cleanup. ApiClient clones finalized multipart on auth refresh
  while keeping the same loading/mutation tracking operation.

Global app menu:

- New backend mobilemenu package and Flyway V35 singleton settings; authenticated
  GET /api/mobile-menu, ADMIN PUT /api/admin/mobile-menu with {version, modules:
  [{key,visible}]}. Exact 13-key list validated; pessimistic lock + @Version returns
  stale409 rather than overwriting another admin. Stores last updater/time.
  Missing configuration fails503 rather than re-enabling every module silently.
- App Thêm → Sắp xếp menu app: drag order, toggles, explicit global confirmation.
  Visibility intersects existing permissions, including for ADMIN. More/Profile/
  Notifications/Admin recovery stay outside hideable modules. Config refreshes on
  startup/resume or pull-to-refresh, not real-time push. Initial failure exposes
  only safety entries; later failure retains the in-memory config, not a disk cache.
- Bottom menu is at most four modules plus More; More uses the same ordering.
  Nutrition has its own key and hidden state also removes the Fitness nutrition
  tab. Fixed narrow set-type dropdown overflow and dynamic TabController lifecycle.
  Monotonic menu versions prevent stale GET overwriting a successful save.

Verification: full JDK21 backend suite 146 tests, zero failures/errors, 2 skipped.
Flutter final combined suite 30 tests passed, including import confirmation at
360px, snapshot display, selection preservation, multipart refresh, archived
workout editing, draft cleanup and hiding/reopening the nutrition tab. Full
analyze has no errors/warnings; pre-existing info-level lints remain outside
this scope. Final scoped analyze of all changed mobile feature/core paths passed
with no issues. No physical Android/iOS testing or APK release build yet.
PostgreSQL/Flyway staging validation remains outstanding (Docker engine unavailable
in preceding session). Guidance and smoke checklist: docs/MOBILE_TRAINING_CATALOG_MENU.md.

Next: validate V32–V35 against PostgreSQL staging; deploy backend before new app.
Then build APK with the normal script and test file choose/save, real account
permissions, plan start/cancel/finish/edit, token-expired multipart import and
global menu changes across two accounts/devices. Web sources unchanged this turn.

## Latest handoff: training, nutrition and catalog bulk import (2026-10-25)

Implemented the approved web/backend proposals with three workers plus independent
code/QA review. No mobile, Lunch, production data, push or deployment changes.

- Plans: rest/rep-range/coaching prescriptions, duplicate plan/day, reorder,
  multiple-exercise selection, owner-scoped drafts and optimistic plan version.
  Starting a plan opens a live unsaved workout; only completion writes history.
  Legacy generate returns an unsaved DTO (null ID, incomplete sets), not a saved
  completed workout. No mobile caller found; preserve this distinction in clients.
- Workouts: paged date/exercise-filtered history and full session edit through
  PUT /api/workouts/sessions/{id}/details. Preserve per-set rest and archived
  historical exercise references; new exercises must be active and approved.
  Volume counts completed non-WARMUP sets, with current-page totals labeled.
- Catalog: normalized accent-insensitive search, muscle/equipment filters,
  details/images, editable food micronutrients, source/coverage and portion views.
  Seeders insert missing seedKey records instead of overwriting edits/archive.
  Renames made before seedKey rollout cannot be reliably matched automatically.
- Nutrition: paged/debounced server food search, ID hydration for selected/copied
  foods and historical label/portion/source snapshots alongside nutrient snapshots.
  Old labels backfill current data; original past labels cannot be reconstructed.
  Editing an old meal warns about recalculation. No implicit gram/ml conversion;
  gram-estimated liquid photo results fall back to a warned editable serving.
- ADMIN-only catalog import: CSV/XLSX or pasted TSV, templates/export, header
  mapping/explicit ignore, normalized before/after preview, errors/duplicates,
  explicit create/update/skip and optional clears. Blank update fields preserve
  existing data. Actor-scoped batch history/source SHA-256, 24-hour expiry,
  transaction, same-batch idempotent retries and stale-update conflict checking.
  Security matcher protects template/export as well as writes. Bounds: 500 rows,
  2 MB upload, 5 MB expanded XLSX; rejects formulas/macros/external links/XXE.
  Export omits images; blank image reimport preserves existing images. No batch
  undo or global duplicate lock across different simultaneously committed batches.

New migrations: V32 training prescriptions/version, V33 catalog seed/search and
meal snapshots, V34 import batches. Deploy backend first, then web. New import
package and shared CatalogText helper; modified workout/workoutplan/nutrition
services, DTOs/repositories and five web pages. Usage: docs/CATALOG_IMPORT.md.

Verification: final full JDK21 backend suite 139 tests, zero failures/errors,
2 skipped. Web lint/build and 40 tests passed. Five production-build Playwright
tests passed (mocked API, not production writes): mobile planner widths,
explicit import confirmation and plan start without history writes.
Docker engine unavailable: real PostgreSQL/Flyway/Testcontainers migration
validation remains required before release. Next: start Docker, validate V32–V34
on a PostgreSQL staging copy, deploy backend/web, manually smoke admin import,
USER denial, plan start/cancel/finish/edit, meal snapshot and seed restart safety.

## Latest handoff: personal wallet balance reconciliation (2026-10-25)

User reported stale personal finance data and asked for DB clearing or a way to
correct wallet balances. Implemented owner-scoped wallet reconciliation instead
of deleting production history; no external DB connection or production writes.
Web Finance overview/settings expose “Đối soát”: enter actual balance (including
zero/negative), required reason, preview difference and explicit confirmation.
Latest balance is loaded on open; a stale expected balance returns 409 and
requires review/confirmation again. Paginated adjustment history remains visible.

New POST /api/finance/accounts/{id}/reconcile and GET
/api/finance/accounts/{id}/reconciliations. Reconciliation adjusts openingBalance
by the difference, preserving existing balance API/mobile compatibility and all
transactions/reports. It writes before/after balance and baseline plus reason to
finance_balance_reconciliations (new Flyway V31). Finance balance writes lock
owner accounts in stable ID order to serialize transfers/edits/reconciliations.
Archived wallets are history-only; admins cannot access other owners' wallets.
Company Lunch funds and Todo data are untouched.

Verification: 14 Finance backend unit/integration tests passed (4 new tests for
balance math/transfer/VOID, reports unchanged, zero/negative, stale/owner/archive
and input validation). Web lint, all 34 tests and build passed; two new UI tests
cover explicit confirmation/fresh snapshot/zero and recovery after conflict.
No live PostgreSQL migration validation, push, deploy or mobile build performed.
Next: deploy backend first (Flyway V31), then web; open Finance → Đối soát số dư
ví, reconcile each wallet to real cash/bank balance and verify audit history.

## Latest handoff: web convenience and recoverable drafts (2026-10-25)

Implemented requested improvements with three workers and independent QA/code
review. Dashboard has permission-aware quick-entry links that open forms; ADMIN
bypass matches route permissions. Notification inbox opens exact Todo/event
details through new owner-scoped GET /api/todos/{id} and /api/schedule/{id}; Todo
notifications expose completion and 10-minute snooze with API error handling.

Workout, Todo, Schedule, Nutrition and Finance have account-scoped recoverable
local drafts (7-day expiry, explicit restore/discard, no image data). Logout
cleans current-owner drafts. Journal plaintext drafts are explicit opt-in,
session-only for 12 hours and unavailable with PIN enabled; editors wait for
privacy settings and validate restored values. Failed saves preserve content.
Workout recovery counts accumulated active duration, excluding browser-closed
time; reuse recent workout resets set completion. Long forms collapse optional
fields. Nutrition copies a prior meal to editable draft; Finance reuses posted
transactions as new unsaved templates with active account/category validation.

Todo supports inline checklist, start, date shifting that preserves independent
time offsets, and undo for nonrecurring completion. Quotes offer archive undo.
Todo/calendar/finance and exercise-picker preferences are owner-scoped. Schedule
creates events from a selected day and warns of overlaps in the inspected time
window. Calendar API adds originalStartAt/carryOver for truthful carry-over
badges, without changing stored dates. Recurrence behavior is retained.

Reminder rows now retain identity/sentAt during full-form edits, disabled
reminders are excluded from delivery, and explicit snooze enables reminders.
Todo updates flush before response and use microsecond timestamps so undo's
staleness check matches a subsequent read. This is a stale-change check, not
an atomic cross-client version lock; simultaneous writes remain a limitation.

Verification: full JDK21 suite 109 tests, zero failures/errors, 2 skipped;
after the timestamp fix, 12 Todo unit/integration tests passed. Web 32 tests
passed; final lint/build passed including exercise preferences/archive undo.
Three production-preview Playwright tests passed
at 320/375/390px, using mocked account/API responses: month calendar/drawer fit,
new Todo focuses editor, draft survives reload and no data is auto-posted.
Run npm run test:e2e:convenience to build then repeat these checks. Actual
phone keyboard, real image/API and full multi-module device tests remain manual.
No schema migration, mobile source/build, production writes, commit or deploy.
Deploy backend first, then web for the new detail endpoints/calendar fields.

## Latest handoff: responsive web and Todo planner (2026-10-25)

Implemented approved review improvements using three implementation agents and
independent QA/code review. Default/unknown routes now lead to Dashboard.
Page-level render errors preserve the navigation shell and allow retry or
navigation to another page. Mobile header/drawer, shared dialogs and assistant
use bounded widths/dynamic viewport space. Schedule month opens a selected-day
agenda; event actions are visible on touch, with larger completion/edit targets.
Finance, Nutrition, Dashboard, Workout Plans and Weekly Report received narrow
screen layouts, wrapping and compact chart dates.

Todo web uses new owner-scoped GET /api/todos/page with SQL filtering, counts,
bounded pagination and stable sorting. Legacy GET /api/todos remains available
for mobile. TODAY includes unfinished carry-over; overdue/upcoming only include
active tasks. Completing/deleting the final row clamps pagination. New/edit
focuses the form; checklist typing retains focus. No migration required.

Verification: full JDK21 backend suite 105 tests, no failures/errors, 2 skipped;
web lint, 11 unit tests and production build passed. Four existing SPA route
browser checks passed. Attempted authenticated mobile browser checks could not
restore the mocked session; the experimental harness was removed, so visual
320/375/390px validation remains outstanding. No commit/push/deploy or mobile
source changes. Deploy backend before web because Todo uses the new endpoint.
Next: validate signed-in planner/finance/nutrition on a phone, test last-page
completion and carry-over, then deploy backend followed by web when requested.

## Latest handoff: production web/backend and Android photo draft release (2026-10-24)

Found JDK 21 at `C:\Users\anime\.jdks\jdk-21` and used it only in the test/build
process environment. Backend suite passed: 103 tests, 0 failures/errors, 2
skipped. Pushed backend receipt endpoint commit `b42cb4a7` to `main` first;
Render `/api/health` confirmed `UP` and exactly that source commit. Pushed web
commit `c47ab8b1` next; Vercel `ancai` production deployment was Ready and
`https://ancai.vercel.app/api/health` reached the updated Render backend. The
`HOME` branch was read for comparison only; all pushes used `main`.

Mobile now has editable, unsaved photo drafts for Nutrition and Finance,
including a camera/gallery choice. Receipt analysis still requires explicit
account/category selection and save confirmation. Added the official
`image_picker` dependency, iOS camera/photo usage descriptions, and bumped app
version to `1.2.5+11`. Pushed mobile source commit `779a534c` to `main`.
Flutter analyze passed with `--no-fatal-infos` (43 existing info-level lints;
no errors/warnings), all 10 Flutter tests passed, and the Android release build
completed. APK:
`mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`;
versionCode 11, versionName 1.2.5, 64,584,788 bytes, SHA-256
`5A086A2E28F0EFB86E7433D235435FCA2AD7CBDDBE064BD5C41B371C8A4D3BED`.
The build script verified the notification drawable in the APK. No device
installation/camera smoke test or iOS build was possible here. Next: install
the APK on a device, test camera/gallery, >1.5 MB rejection, uncertain food
match, manual draft edits, account/category selection and cancel flows.

## Latest handoff: web quick-entry and free-workout UX (2026-10-24)

Implemented three parallel web improvements without changing Lunch or mobile.
Nutrition photo analysis now maps recognized food names conservatively to the
approved food catalog, lets the user correct/skip each match, then adds selected
foods to an editable unsaved meal draft. Gram quantities are used only when the
catalog food has serving-size conversion data. The photo picker validates type
and size and prevents repeated analysis while pending. Finance can capture or
upload a receipt and call authenticated `POST /api/finance/receipt/analyze` for
an ephemeral Gemini estimate of amount, time, merchant and note. The user must
still choose account/category and confirm the transaction; no image or
transaction is saved by analysis. Finance guards against stale AI responses,
rate-limits and validates images server-side, and bounds/redacts AI text. The
free-workout dialog has responsive set controls, a fixed action footer, and
collapsible optional fields and advanced suggestions; workout API/save logic is
unchanged.

Changed web NutritionPage, FinancePage/finance.api, WorkoutPage; backend finance
controller, ReceiptAnalysisService and DTO, plus focused service tests. Web
lint, 11 Vitest tests and production build passed; `git diff --check` passed.
An independent read-only review identified three issues (stale finance response,
nutrition image validation/loading, AI text sanitization); all were addressed.
Backend compilation/tests were not run because this workstation has only JDK 17
and the project requires JDK 21. Next: run `backend\\mvnw.cmd test` with JDK 21;
smoke-test receipt/photo drafting with real authorized accounts, including bad
images, uncertain matches and manual edits while analysis is pending. Deploy
backend before web for the new finance endpoint. No production deploy or mobile
work was done in this task.

## Latest handoff: free-workout web UX (2026-10-23)

User narrowed Workout to UX only (no photo import). Updated only
`frontend/fittrack-frontend/src/pages/WorkoutPage.tsx`: responsive mobile set
cards with Kg/Reps/RIR labels and a full-width completion control; scrollable
dialog with a fixed footer; optional advanced suggestions collapsed by default;
Vietnamese free-workout title. API/save logic unchanged. Independent read-only
QA/reviewer passes found no logic blocker; their mobile grid observation was
addressed with explicit row spans. Web lint, 11 Vitest tests, and production
build passed. Existing logged-in Brave tab was not accessible to automation
(no remote-debugging port); visual review at 375px remains needed. Do not
confuse this UX work with the separate, unfinished photo-to-draft plans for
Nutrition and Finance.

## Latest handoff: project-scoped Codex multi-agent starter (2026-10-23)

Adapted the user's `E:\Dowload\codex-multi-agent-starter` into FitTrack without
overwriting existing project instructions or touching application code. Added
`.codex/config.toml`, four read-only-by-instruction custom agent definitions
(`ba_analyst`, `db_analyst`, `qa_analyst`, `code_reviewer`), the repo skill
`.agents/skills/feature-pipeline/SKILL.md`, and `docs/CODEX_MULTI_AGENT.md`.
`AGENTS.md` links to the optional workflow. Removed the starter's ineffective
`sandbox_mode` fields: subagents inherit parent permissions. The skill keeps
plan approval before substantive implementation and does not authorize deploy
or production writes. No agents were launched for this configuration task.

Verification: Codex CLI 0.162.0-alpha.17.2 starts from the project root without
a config parse error and reports multi-agent enabled; all five TOML files parsed, required agent fields
and skill frontmatter were checked, and `git diff --check` passed. Skill-creator's
quick validator could not run because this workstation's Python lacks PyYAML;
equivalent local structure checks passed. Next:
open the FitTrack root in VS Code, start a fresh Codex conversation, and run
the read-only discovery prompt in `docs/CODEX_MULTI_AGENT.md`.

## Latest handoff: Nutrition web render crash (2026-10-07)

The Nutrition page crashed after successful HTTP 200 responses because the web
expected `recent`/`collections`, but `/api/nutrition/convenience` returns
`recentFoods`/`savedMeals`. Web types and rendering now match the backend DTO;
saved-meal display uses per-serving totals. The save-collection request now
sends `servingAmount`/`servingUnit`, and successful saves refresh quick meals.
Changed only `frontend/fittrack-frontend/src/api/nutrition.api.ts`,
`src/pages/NutritionPage.tsx`, and added `src/pages/NutritionPage.test.tsx`.
Verification: web lint, all 11 Vitest tests, and production build passed.
Deploy web only, then smoke-test `/nutrition` with an empty and a populated
quick-meal list plus the save/reuse flow. No backend or mobile deployment needed.

## Current task: new-account permissions and planner performance (2026-10-07)

Status: implemented locally; deploy backend before web/mobile clients. Existing
accounts retain their saved permissions. New regular users get Fitness, Health,
Chatbot, Todo, Schedule, Quote, Finance and Journal by default; Lunch is off.
The role remains USER, so admin operations are still restricted.

- Registration, entity null fallback and Flyway V30 use the same defaults.
- Quote seed already exists at authenticated `POST /api/demo/seed`: it creates
  eight idempotent personal quotes plus workout demo data on demand. It does
  not seed every new account automatically.
- Calendar queries now prune Todo/event rows in the database by owner and
  requested time window; the recurring-event expansion skips elapsed daily or
  weekly periods. Web fetches editable events only for its visible range.
- Schedule reminder scanning excludes old one-off events. V30 adds targeted
  PostgreSQL planner indexes. Existing ID types were not changed: broad PK/FK
  migration carries high risk and no evidence yet points to IDs as the bottleneck.
- Mobile initially requests 30 days back and 60 days ahead, loads Todo and
  Calendar concurrently, offers 60-day extensions, and only uses the legacy
  `/schedule` fallback when `/schedule/calendar` is absent (404/405).

Verification: backend suite 100 tests, 0 failures/errors, 2 skipped; includes
an H2 integration test for bounded calendar queries. Web lint/build and 10
Vitest tests passed. Flutter tests passed 10/10; targeted analysis has no
errors/warnings and retains 18 existing info-level notices. PostgreSQL
migration/index verification still needs a Docker-enabled or staging PostgreSQL
run; Docker was unavailable on this workstation. No APK was built for this task.

Next: deploy backend (Flyway V30), then web; build/deploy mobile separately.
After deployment, register a disposable account and verify permissions, load
Schedule on web/app with long history, and compare Render request durations.
For a production performance diagnosis collect `EXPLAIN (ANALYZE, BUFFERS)`
on a representative planner query without exposing user data or credentials.

## Current task: mobile notification inbox and phone notification recovery

Status: inbox works on device; Android system notification icon corrected in
release `1.2.4+10`. Requires a device/account smoke test. The production
endpoint responds with HTTP 401 without a token, confirming the route is
reachable, but a signed-in response cannot be checked without the user's
session.

### Completed

- Foreground notification inbox now fetches `/api/notifications` immediately
  after authentication. Native plugin initialization and Workmanager scheduling
  run separately, so delays or failures there no longer block the in-app bell.
- API data is published to the inbox before attempting Android/iOS native
  delivery. Native permission, plugin or local storage errors cannot erase a
  successful backend response.
- Native delivery history records only IDs actually displayed. If more than
  three unread notifications arrive together, the remainder stay eligible for
  subsequent syncs. The native test reports failure if permission is revoked
  before Android accepts the notification.
- Added a visible bell and unread count to the app top bar. Opening it requests
  a fresh sync. The Notification screen keeps permission/test controls visible
  even when the API fails and shows its error, retry action and last successful
  sync time. Returning to the foreground also refreshes the inbox immediately.
- Device screenshot confirmed the in-app inbox works but native notification
  initialization failed with `PlatformException(invalid_icon)`. The vector
  `ic_stat_fittrack` existed in source but was removed by Android resource
  shrinking because Flutter references it only by a runtime string.
- Added the drawable to `res/raw/keep.xml` and made the Android build script
  assert that `aapt dump resources` finds it in every APK. Raised Android app
  version to `1.2.4+10`.

### Verification

- Flutter tests: 10/10 passed, including inbox startup, error recovery and
  native delivery failure isolation.
- Flutter analysis: no errors or warnings; 42 existing info-level notices.
- Android release APK built successfully; `aapt` confirms version code 10,
  version name 1.2.4 and packaged drawable `ic_stat_fittrack`.
- APK: `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`
  (SHA-256
  `0284043F8CBD3ECF0418C6BAABB12C0CC5A80A5773BEF3A7EF5BD1C0BBC25AED`).

### Device follow-up

1. Install the APK over the existing app and open the new top-bar bell. If its
   API fails, capture the displayed message and request ID for Render logs.
2. On the Notification screen, grant Android permission and press `Gửi thử`;
   check the phone's notification shade and app notification settings/channels.
3. Trigger a new backend notification for that account and confirm the bell
   and phone notification. Foreground checks run every minute; background
   Workmanager checks are subject to Android scheduling. Instant delivery with
   the app force-stopped still needs FCM and Firebase credentials.

## Current task: web visual enrichment

Status: implemented and verified locally; pending Vercel deployment and browser
smoke testing on desktop/mobile widths.

### Completed

- Added a responsive, code-native FitTrack wellness illustration to the
  Dashboard hero. It combines training, health and progress motifs without any
  external image URL or additional raster download.
- Reworked the shared web empty state with reusable vector artwork and contextual
  variants for workouts, food/nutrition, body progress and notifications.
- Applied the contextual visuals to Exercise, Workout Plan, Workout, Food,
  Nutrition, Body Tracking, Health and Weekly Report empty states.
- Kept all visuals decorative for screen readers, responsive and compatible with
  reduced-motion preferences. No backend, mobile, schema or Lunch flow changed.

### Verification

- Web ESLint passed.
- Vitest passed 5 files / 10 tests.
- Production Vite build passed with 2,621 modules transformed.

## Current task: demo quotes/workouts and Android system notifications

Status: implemented, verified and release APK built; pending backend/web deploy
and physical-device smoke testing.

### Completed

- Extended the authenticated demo seed flow with eight idempotent Vietnamese
  favorite quotes and four recent gym workout sessions (push, pull, legs and
  upper-body technique). Existing workout dates and duplicate quote content are
  preserved, so running the seed action again does not duplicate those samples.
- Added `quotesCreated` to the demo seed response and showed the quote/workout
  counts in the web Dashboard success message. No schema migration was needed.
- Fixed mobile native-notification delivery history: notifications are no longer
  recorded as delivered while Android/iOS notification permission is disabled.
  Granting permission clears the old delivery cache and immediately refreshes
  unread backend notifications.
- The app rechecks permission after returning from system settings and the
  Notification screen now provides a `Gửi thử` action that posts a real native
  notification to the phone's system tray.
- Raised the mobile release to `1.2.2+8`.

### Verification

- Backend clean test: 98 passed, 0 failed/errors, 2 skipped.
- Web ESLint passed; Vitest passed 5 files / 10 tests; production build passed
  with 2,619 modules transformed.
- Flutter analysis has no error/warning and retains 42 existing info notices;
  Flutter tests passed 7/7.
- Android release build passed. `aapt` confirms version code 8/name 1.2.2 and
  `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, and `WAKE_LOCK` permissions.
- APK: `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`
  (61.45 MiB, SHA-256
  `5470F9A80E890192B3D710F72F3A12D3FA8F8D9B227F6FCB639DC429DCD939A3`).

### Remaining device/deployment checks

1. Deploy the backend and web, then use the admin Dashboard demo-data action and
   confirm the returned counts plus owner-scoped quote/workout views.
2. Install the APK, open Notifications, grant permission and press `Gửi thử`;
   verify the item appears in the Android notification shade.
3. Current delivery uses foreground polling and Workmanager background polling
   (minimum 15-minute cadence and subject to Android scheduling). Message-like
   instant delivery while the app is force-stopped still requires a future FCM
   integration and Firebase deployment credentials.

## Current task: mobile API errors and native notifications

Status: implemented, tested and release APK built; requires an Android device
smoke test for the OS permission dialog and background delivery.

### Completed

- Centralized mobile API error parsing so backend JSON, Dio responses,
  validation maps and common HTTP statuses become concise Vietnamese messages
  instead of raw response objects. Production `X-Request-Id` remains visible for
  Render log correlation without exposing request headers or response dumps.
- Added explicit notification-permission UI both after login and on the mobile
  Notification screen. Granting permission immediately posts a native
  confirmation notification so the user can verify system-tray delivery.
- Created Android high-priority channels for reminders and general FitTrack
  updates, added a valid monochrome notification status icon, and routed health,
  Todo, Schedule and Journal reminder types through the reminder channel.
- Existing foreground polling and 15-minute Workmanager background sync now
  surface new backend notifications through Android/iOS native notifications;
  the in-app bell remains the notification history, not the only delivery UI.
- Raised the mobile release version to `1.2.1+7` so the APK can update the prior
  installation cleanly. No backend, web or Lunch source was changed.

### Verification

- `flutter analyze`: no error/warning; 42 existing info-level notices remain.
- `flutter test`: 7/7 passed, including API payload/status/error parsing tests.
- Android release build passed. `aapt` confirms version code 7 and Android
  permissions `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` and `WAKE_LOCK`.
- APK: `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`
  (61.43 MiB, SHA-256
  `7FBD1BDEC600193D24AB2B8918FACEB4D8C4A014A3FA06118F63932BBCC0DB3A`).

### Device smoke test

1. Install over the previous APK, sign in and accept the FitTrack rationale and
   Android notification permission dialog.
2. Confirm the immediate `Đã bật thông báo FitTrack` system notification.
3. Create a health/Todo/Schedule reminder a few minutes ahead, background the
   app and confirm its backend notification reaches the phone. Android may defer
   the periodic worker; exact real-time delivery while force-stopped requires a
   future push provider such as FCM.

## Current task: shared branding and mobile Finance/Planner stabilization

Status: implemented and verified locally; awaiting deployment/install smoke test.

### Completed

- Reused the approved square calligraphy/red-seal app icon as the web brand
  image on desktop/mobile login, sidebar branding, browser favicon and Apple
  touch icon. The optimized public asset is
  `frontend/fittrack-frontend/public/branding/fittrack-logo.png`.
- Fixed mobile Finance requests to send the selected month as the backend
  `LocalDate` contract (`yyyy-MM-01`) for dashboard, budgets and budget writes;
  the former `yyyy-MM` value was rejected before controller execution.
- Fixed mobile Planner calendar range from 395 to 360 days, below the backend
  370-day limit, so unified calendar data no longer falls back unnecessarily.
- Fixed a Planner runtime `RangeError`: the schedule list declared one item too
  many and indexed beyond the returned data whenever the list was nonempty.
- Reworked mobile navigation to render at most five destinations on every
  screen size. When more permissions are enabled, three primary modules plus
  Dashboard and `Thêm` are shown; `Thêm` now lists every allowed module so no
  permission becomes unreachable.
- No backend schema/API, Lunch business logic or Lunch UI source changed.

### Verification

- Web ESLint passed, Vitest passed 5 files / 10 tests and production Vite build
  passed with 2,619 modules transformed.
- Flutter tests passed 3/3. Flutter analysis has no error/warning and retains 44
  existing info-level style/deprecation notices.
- Android release build passed. The new APK is
  `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`
  (61.31 MiB, SHA-256
  `BA38FC87E7C5DDB57B4C6B531DF8D35161D3CC92917BDD3FC6B106B6D9253BDB`).

### Deployment / smoke test

1. Deploy Vercel for the shared logo and favicon.
2. Install the next APK, use a full-permission account and confirm navigation
   never exceeds five items; open hidden modules from `Thêm`.
3. Open Finance for the current and adjacent months and create/edit a budget.
4. Open Planner with empty and nonempty schedule data, then complete a Todo from
   the unified calendar and verify no `RangeError` or 400 range error occurs.

## Current task: mobile module permissions, Finance/Assistant parity and branding

Status: implemented and release APK built locally; backend deployment still
controls whether newly added permission fields/APIs are available in production.

### Completed

- Added `financeEnabled` to the persisted Flutter auth user contract so refresh,
  relaunch and profile refresh retain the same permission value as web/backend.
- Added permission-aware native mobile entry points for Personal Finance and
  FitTrack PT. Phone navigation places them under `Thêm`; wide layouts expose
  them as navigation destinations. Users without the corresponding flag do not
  see them; admins retain the documented bypass.
- Added native Finance dashboard, monthly transaction create/edit/void,
  account/category create/edit/archive, monthly budget create/edit/delete and
  recurring confirm/snooze/archive flows using the real `/api/finance` APIs.
- Added native Assistant consent, chat, proposed-action confirmation, history
  deletion and privacy flows using `/api/assistant`; no model secret is stored
  in the app.
- Added Finance and Chatbot switches to mobile account administration and added
  all active module flags to the mobile profile/permission-aware guide.
- Replaced Android and iOS launcher icons with a square, safe-area version of
  the user-provided black-ink calligraphy and red seal artwork. The source master
  is `mobile/fittrack_mobile/assets/branding/app_icon_master.png` and launcher
  assets are generated by `flutter_launcher_icons`.
- Raised Android `minSdk` from 24 to 26 because `health` 13.x declares API 26;
  this fixes the release manifest merge without unsafe library overrides.
- No backend, web or Lunch business/UI source was changed.

### Verification

- `flutter_launcher_icons` generated Android adaptive/legacy and iOS icons.
- `flutter analyze` completed with no error or warning; 44 info-level style/
  deprecation notices remain across the existing project.
- `flutter test` passed 3/3.
- Production release build succeeded against the configured Render API. Output:
  `mobile/fittrack_mobile/build/app/outputs/flutter-apk/app-release.apk`
  (61.2 MB).

### Follow-up smoke test

1. Install on Android 8.0+ and verify cold launch, persisted login and the new
   launcher icon under both circular and rounded-square launchers.
2. Grant/revoke Finance and Chatbot from an admin account, refresh the user's
   profile/relogin, and confirm both modules appear/disappear on phone and tablet.
3. Exercise Finance CRUD on a test account and confirm balances/reports match
   web; consent to Assistant, chat, reject then confirm a proposed action.
4. Confirm the deployed backend includes the latest auth/profile permission
   payloads before diagnosing a missing module as a mobile defect.

## Repository and deployment

- Repository: `lonezu03/FPTIS_CheatCode`, branch `main`.
- FitTrack root: `Project/fittrack_ai/`.
- Current pushed baseline: `ba5cdb11` (`15092026- Lần 3`).
- Active backend: `backend/`; do not use or stage `backend/demo/`.
- Web source: `frontend/fittrack-frontend/`; Vercel build root remains
  `frontend/`.
- Production web: `https://datcom-nhalam.vercel.app`.
- Production API:
  `https://https-github-com-lonezu03-fptis.onrender.com/api`.
- Production schema uses Flyway and `ddl-auto=validate`. The pushed baseline is
  through V25 and the current local Journal work adds V26-V29; production
  `flyway_schema_history` has not been checked during this session.

## Current task: Personal Journal V1/P1/P2

Status: implemented and verified locally; awaiting commit and backend-first deployment.
Backend, web and mobile were completed together. No Lunch business or UI file
was changed.

### Completed in the current local change

- Added independent `journalEnabled` authorization to User, registration/auth,
  profile/dashboard responses, account administration, backend feature filter,
  web routes/sidebar and the permission-aware usage guide. New regular accounts
  still default to Lunch only; admins bypass the flag.
- Added Flyway V26 with 40 curated Vietnamese prompts and owner-scoped prompt
  display, journal entry and reminder setting tables.
- Added `/api/journal` for a stable daily prompt, skip/no-repeat cycles,
  prompt/free-form entry CRUD, private search/filter/pagination, prompt browsing
  and reminder settings. Deleting another user's entry is impossible.
- Added `/api/admin/journal/prompts` management. There is intentionally no admin
  endpoint for reading user entries.
- Added the responsive web Journal page with Today, History and Prompt Library,
  optional title/mood, free-form writing, editing/deleting and reminder time.
- Added backend integration coverage for stable/no-immediate-repeat prompt
  assignment, owner isolation, CRUD and reminder settings.
- Added Flyway V27-V29 for prompt packs, followed packs, owner-scoped tags,
  entry images, private lock sessions and PIN rate limiting. V28 expands the
  curated seed library from 40 base prompts to 320 controlled prompt variants.
- Added prompt depth switching, pack priority, On This Day, month/mood stats,
  advanced history filters, complete prompt-library search/filter/pagination
  and soft-delete while keeping prompts and free-form writing in one entry model.
- Added explicit opt-in personalization from FitTrack activity and AI follow-up.
  Both require the Journal toggle and account-level assistant consent; content
  is not sent to Gemini unless both are enabled.
- Added Markdown and print-to-PDF export. Admin prompt management now includes
  pack create/edit/archive and prompt assignment, without any user-entry read
  endpoint.
- Added a 4-8 digit Journal PIN with hashed, revocable 12-hour unlock sessions,
  five-attempt/15-minute rate limiting and a web unlock header. Flutter stores
  the unlock credential securely and may gate its reuse with device biometrics.
- Added web and Flutter Journal experiences for prompt/free-form writing, mood,
  tags, up to four images, packs, fully paged prompt discovery, reminders, lock
  and private history. Journal notifications deep-link to the module on both
  clients.

### Verification for Journal V1/P1/P2

- Full backend Maven suite passed locally: 97 tests, 0 failures/errors and 2
  PostgreSQL/Testcontainers release suites skipped because Docker was not
  available. The final Journal-focused suite passed 5/5 after adding coverage
  for the five-failure PIN lockout; the release JAR packaged successfully.
- Web ESLint passed; Vitest passed 5 files / 10 tests; the TypeScript/Vite
  production build passed with 2,619 modules transformed.
- Flutter tests passed 3/3. The new Journal screen passes targeted analysis with
  no issue; full `flutter analyze` reports 36 pre-existing `info`-level notices
  elsewhere and no warning/error. Android/iOS release signing was not performed.
- Production PostgreSQL execution of V26-V29 remains a Render deployment task.

### Deployment and smoke test

1. Deploy Render backend first and confirm Flyway V26, V27, V28 and V29 succeed.
2. As admin, grant `journalEnabled` to a test user; create/edit/archive a prompt
   pack and assign a prompt to it.
3. As that user, answer/skip/switch depth, write a free-form entry with tag,
   mood and image, follow a pack, then verify filters, On This Day and exports.
4. Turn on assistant consent plus each Journal AI toggle separately and confirm
   no AI call is allowed until both consents are active.
5. Set a PIN, confirm other Journal calls return 423 without an unlock header,
   unlock successfully, and verify repeated wrong attempts are rate-limited.
6. Confirm another user and admin cannot query that user's entry by ID.
7. Deploy Vercel web after backend checks; build/release mobile only after the
   deployed API smoke test succeeds.

## Previous task: Schedule completion, workout-plan editing and catalog enrichment

Status: implemented and verified locally; awaiting review, commit and deployment.
The user explicitly requested web/backend only, and no mobile file changed.

### Completed in the current local change

- Schedule DAY/WEEK/MONTH/LIST views now let users complete an OPEN or
  IN_PROGRESS Todo directly. The UI calls the existing Todo transition API and
  invalidates calendar, Todo and Dashboard caches; recurring Todo behavior
  remains owned by `TodoService`.
- Added owner-scoped `PUT /api/workout-plans/{id}`. Updating a plan replaces its
  nested days/exercises transactionally through orphan removal while preserving
  the plan identity and creation date. Only active, approved exercises can be
  saved, and create/update now share structural validation.
- The workout-plan web editor supports load/edit/cancel/save with gym-oriented
  defaults and keeps create/delete/generate-session behavior unchanged.
- Reworked `ExerciseSeeder` into an idempotent upsert and added 49 commercial
  gym exercises focused on machines, Smith machine, barbells, dumbbells,
  adjustable benches and cables, with Vietnamese technique/safety descriptions.
  Existing user-submitted exercises are not overwritten.
- Enriched 23 common seeded foods with fiber, sugar, sodium, potassium, calcium,
  iron, vitamin C, water and gram-equivalent serving data. Values are explicitly
  marked ESTIMATED and do not replace existing non-null or verified values.
- Per the user's follow-up, no image was added or changed. Both seeders preserve
  `imageUrl` so the admin can curate exercise and food images manually.
- No Flyway migration was needed because the existing schema already contains
  all fields; the idempotent seeders update Aiven data on backend startup.

### Finance transaction hotfix already in the pushed baseline

- Replaced the static JPQL transaction search containing nullable parameters
  with a dynamic JPA Specification. Empty account, category, type and text
  filters are now omitted from SQL instead of being bound as untyped nulls,
  avoiding PostgreSQL parameter type-inference failures.
- Preserved owner scoping, inclusive date selection, destination-account
  matching for transfers, text/type/category filters, pagination and descending
  transaction ordering.
- Added `FinanceTransactionQueryIntegrationTest` to execute the no-filter
  monthly request and a combined-filter request through real Hibernate/JPA.
- No schema migration, web contract, Lunch file or mobile file changed.

### Completed in the pushed Finance baseline

- Added independent `financeEnabled` authorization to User, auth/profile/
  dashboard responses, admin account management, backend feature filtering,
  web route/sidebar and the main Dashboard Finance card. Admin bypasses the
  module flag; new regular accounts still default to Lunch only.
- Added Flyway V25 owner-scoped tables for accounts, categories, transactions,
  monthly budgets and recurring rules.
- Added `/api/finance` account/category/transaction/budget/recurring/dashboard/
  monthly-report APIs and the initial responsive Vietnamese Finance page.
- Added positive-amount `EXPENSE`/`INCOME`/`TRANSFER` accounting. Opening balance
  is not income; transfers affect two account balances and are excluded from
  reports; `VOID` transactions remain stored and are excluded from totals.
- Added five expense natures: `FIXED_MANDATORY`, `ESSENTIAL_VARIABLE`,
  `TRUE_EXPENSE`, `SAVING`, `DISCRETIONARY`. The selected nature is stored on
  each expense so it can override the category default.
- Added budget projection and deduplicated 80%/100% notifications. Recurring
  rules notify but never auto-post; the owner explicitly confirms the real
  transaction.

### Completed in the pushed Finance follow-up

- Rebuilt the Finance web page with typed API payloads and create/edit flows for
  transactions, money accounts, categories, budgets and recurring rules.
- Added transaction filters for text, type, account and category, paginated
  history, visible VOID state, clearer totals and responsive onboarding.
- Added descriptions for all five expense natures and lets users override the
  category default on both ordinary and recurring expenses.
- Added recurring confirmation labels appropriate to expense, income and
  transfer, plus a “Nhắc lại ngày mai” action; archive confirmations preserve
  history.
- Added recent-category quick actions, default Vietnamese subcategories and
  Budget/Upcoming sections to the Finance overview.
- Added category parent selection and backend validation that a parent is
  active, belongs to the same owner, is not itself and has the same income/
  expense kind.
- Archiving an account now also stops active recurring rules that use it.
  Archived transactions cannot be revived by editing; repeated void is
  idempotent; archived categories cannot receive new budgets.
- Corrected web end-of-month calculation so UTC conversion cannot shift the
  requested date in positive time zones.
- Added a permission-aware Finance section to the interactive usage guide.
- Updated `AGENTS.md`, `docs/API.md` and `CHANGELOG.md` with Finance contracts.
- No Lunch business/UI file and no mobile file was changed in this follow-up.

### Verification

- Full backend Maven suite passed: 93 tests, 0 failures/errors; the two
  PostgreSQL/Testcontainers release suites were skipped because Docker was not
  available to this test run.
- The backend release JAR also packaged successfully with
  `mvnw -DskipTests package`.
- The final Finance service suite passed 8 tests, including default Vietnamese
  subcategory seeding and recurring snooze; the earlier combined Finance/
  permission/admin run passed 14 tests.
- Web ESLint passed; Vitest passed 5 files / 10 tests; TypeScript/Vite production
  build passed with 2616 modules transformed.
- PostgreSQL execution of V25 remains a CI/Render task if it has not already
  deployed; local compile does not execute Flyway against PostgreSQL.

### Deployment order and smoke tests

1. Commit/push only the FitTrack files from this task; unrelated deletions above
   the FitTrack root belong to the user and must remain untouched.
2. Deploy Render backend first. Startup runs the idempotent catalog seeders; no
   Flyway version is added by this change.
3. Deploy Vercel web, then complete a Todo from each calendar presentation used
   in production and verify recurring Todos create at most one next occurrence.
4. Create a plan, edit its name/days/exercises, reload, and generate a workout
   from an updated day.
5. Verify gym exercises and food micronutrients are present; add images manually
   through the existing admin catalog UI when ready.

## Stable platform summary

- Auth uses JWT access/refresh with secure HttpOnly web cookies and persistent
  mobile secure storage. Registration is immediately usable and defaults to
  Lunch-only permissions; forgot-password OTP is sent only to the stored email.
- Lunch supports multi-menu ordering, multiple portions, proxy beneficiaries,
  debt/fund ledger, payment approval, priced extras, review/comment/images and
  Nutrition sync. Do not modify its business rules during Finance work.
- Fitness includes exercise approval, searchable muscle/equipment picker,
  workout plans, live grouped workouts and deterministic Workout Intelligence.
- Nutrition/health use trusted diary states and nullable micronutrients; Planner
  uses Todo recurrence plus the unified calendar; Quotes use owner-scoped daily
  no-repeat rotation.
- Web/mobile shared request tracking blocks duplicate concurrent writes. Backend
  authorization remains the security boundary for every module.

## Known follow-up items

- Mobile Finance UI/parity is intentionally deferred until the user explicitly
  reopens app work.
- Savings goals, CSV import/export, receipt OCR, bank synchronization, AI
  categorization and Lunch-ledger integration are outside Finance V1.
- Production Flyway version and authenticated Finance smoke tests must be
  confirmed after deployment; do not infer them from a successful source build.
- Exercise and food images are intentionally left for manual admin curation;
  the catalog seeders preserve existing `imageUrl` values.
