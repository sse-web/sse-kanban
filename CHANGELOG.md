# Changelog

All notable changes to **SSE Kanban Web** and its **Render Socket.IO Backend** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.9.0] - 2026-12-12

### Added
- **Circular User Avatar Dropdown (`src/components/others/user-avatar-menu.tsx`):**
  - Replaced the wide `[Avatar + Name + Sign Out]` navbar pill on the Home page (`/`)—and added consistent avatar menus on `/kanban/[boardId]`, `/kanban/[boardId]/[topicId]`, and `/u/[username]`—with a compact circular photo button opening a portal dropdown (name, `@username`, email, My Kanban Boards, Public Profile, Manage SSE Account, and Sign out).
- **Completed & Incomplete Task Counters (`src/lib/task-stats.ts`, `/api/kanban`, `/api/kanban/[id]`, `/api/u/[username]`, `/api/kanban/reorder`):**
  - Added accurate **Completed** and **Incomplete** task counts plus progress bars on Home board cards, the Home Tasks Overview stat card, Board Details & Topic cards (`/kanban/[boardId]`), Public Profiles (`/u/[username]`), and live Board Headers.
  - Automatically syncs `task.completed` inside `POST /api/kanban/reorder` whenever a card is moved into or out of a Done column.
- **Mobile-Friendly Kanban Board Experience (`src/components/kanban/topic/index.tsx`, `column/index.tsx`, `task/index.tsx`, `src/app/globals.css`):**
  - Added a mobile-only (`< 768px`) column switcher tab bar with **Focus** (single full-width column) vs. **All** (horizontal scroll) toggle and inline `+ Col` creation while leaving desktop and tablet layouts untouched.
  - Added 2-tap **Quick Complete (`✓`)** and **Quick Move (`⇄`)** actions on editable task cards for effortless mobile updates without touch drag friction, and capped tall cover thumbnails on phones.

### Fixed
- **False OAuth Login Error Banner (`src/app/api/auth/callback/sse/route.ts`, `src/app/api/auth/login/route.ts`, `src/app/page.tsx`):**
  - Deduplicated duplicate/prefetch callback hits for the same single-use OAuth `code` and added an existing-session fallback so already authenticated users never see `token_exchange_failed (invalid_grant: invalid code)`.
  - Stripped `authError` from the URL on load and suppressed stale error banners whenever a valid session is active.
- **Board Header Layout & Duplicate AppLauncher (`src/components/kanban/topic/header.tsx`, `src/components/others/app-launcher.tsx`):**
  - Removed the conflicting legacy `.css-15ykzse` unlayered flex rule so the left Back button is never clipped on mobile, and updated `AppLauncher` to merge classes with `cn()` so only one launcher icon renders per viewport.

## [2.8.0] - 2026-12-11

### Added
- **SSE App Launcher Across Navigation Headers (`src/components/others/app-launcher.tsx`, `GET /api/launcher-apps`)**:
  - Added a portal-rendered 9-dot (`LayoutGrid`) **SSE App Launcher** button across the Home navbar (`/`), Board Topics header (`/kanban/[boardId]`), Kanban Board header (`BoardHeader` on both mobile and desktop), public user profile header (`/u/[username]`), and legal pages (`/privacy`, `/terms`).
  - Added cached server-side proxy (`GET /api/launcher-apps`) fetching up to 6 pinned Studio Apps from **SSE Accounts** (`/api/apps`) with sanitized SVG/logo icons, active host (`Here`) indicator, refresh button, **More Apps** directory link (`${SSE_ACCOUNTS_URL}/apps`), and graceful fallback if SSE Accounts is unreachable.

## [2.7.1] - 2026-12-10

### Fixed
- **Full-Area Clickable GitHub Issue & PR Links**:
  - Stopped `onPointerDown`, `onMouseDown`, and `onTouchStart` propagation on the `GH #` / `PR #` link badge inside Kanban task cards (`src/components/kanban/task/index.tsx`), increased tap padding, and disabled pointer events on top-right priority icons so `@hello-pangea/dnd` drag sensors never swallow taps/clicks on the badge.
  - Turned the entire GitHub Issue/PR status header row (icon, title, middle area, and `Open ↗` / `Closed ↗` / `Merged ↗` pill) and Attached Pull Request rows inside `src/components/kanban/edit/overview/index.tsx` into full-area clickable links.
  - Included the branch icon inside the clickable repository link in `BoardHeader` (`src/components/kanban/topic/header.tsx`) on both mobile and desktop.

## [2.7.0] - 2026-12-10

### Added
- **2-Step Direct Board Wizard & Optional Topic GitHub Setup**: Creating a Direct Kanban Board on `/` now uses a clean 2-step flow (Step 1: Board Details → Step 2: Customizable Columns, Issue Opener & Done Column mapping, Pull Requests toggle, and optional GitHub Repository `CustomDropdown`). Multi-Topic Workspaces skip Step 2, and creating a Topic inside `/kanban/[boardId]` now includes an optional GitHub Repository dropdown.
- **Strict Issue-Opener Column Rule & Manual "Create GitHub Issue" Button**: Tasks auto-create a GitHub Issue **only** when created directly inside the configured **Issue Opener** column (`link.openColumnId`). Tasks created in other columns stay local Kanban tasks (even if later dragged into the Issue Opener column) and display a manual **Create GitHub Issue** button (`POST /api/kanban/tasks/github-issue`) inside the task drawer.
- **GitHub Issue Deep-Links (`?column=...&task=...`)**: Every GitHub issue created or synced from SSE Kanban includes a `[Click here to open in SSE Kanban ↗]` link pointing to `/kanban/[boardId]/[topicId]?column=[columnId]&task=[taskId]`. Opening that link automatically opens the exact task drawer and scrolls the card into view. Task **Copy task link** also copies this direct deep-link.
- **Lock / Unlock GitHub Issues & Mute Notifications**: Added `POST /api/kanban/tasks/github-controls` and Overview drawer controls to lock/unlock GitHub issues or PRs (with custom lock reason selector) and disable/mute task notifications (`notificationsMuted`).
- **Pull Requests Sync, Management & Attached PRs on Issues**:
  - Added optional Pull Request syncing (`syncPullRequests`, `prColumnId`, `pull_request` webhook events) with `PR #123` badges, `Draft`/`Open`/`Merged`/`Closed` states, `head → base` branch indicators, and in-drawer **Merge PR** (Squash / Merge commit / Rebase), **Close PR**, and **Reopen PR** controls.
  - GitHub Issues automatically detect and display their **Attached Pull Requests** (combining timeline cross-references and PR body `#N` references) with live refresh, status pills, GitHub links, and a 1-click **Manage** button when the PR is synced on the board.
- **Smart History-Aware Back Buttons (`BackButton`)**: Replaced hardcoded Home links across Kanban boards, topic pages, `/u/[username]`, `/privacy`, and `/terms` with a history-aware back button that navigates 1 page back (`router.back()`) with smart parent-page fallback (`/kanban/[boardId]` or `/`).

### Fixed
- **Mobile Board Header Layout**: Redesigned `BoardHeader` into a balanced mobile layout with `[←] Title [⋮]` anchored cleanly on the top row and the GitHub repo pill + `Fixed column` toggle aligned on a compact secondary utility row.
- **Multi-Topic Card Count Display**: Multi-Topic cards on `/` and `/u/[username]` now display the topic count (`X topics`) instead of aggregated column/task counts, while Direct Board cards show `X cols · Y tasks` with proper singular/plural labels.
- **Deduplicated Task Card Avatars**: Deduplicated `TaskAssignees` by `user.id` so identical user avatars never double-render on a card.

## [2.6.1] - 2026-12-09

### Fixed
- **SSE Accounts `GitHubUsername` Claim Mapping**: Updated `/api/auth/callback/sse` and `fetchSsePublicProfile` in `src/lib/board-access.ts` to read SSE Accounts' `GitHubUsername` field directly (alongside `githubUsername`, `github_username`, and `socials.github.username`), normalize it, save it to `User.githubUsername`, and match board member invites against `githubUsername` in `/api/kanban/[id]/members`.

## [2.6.0] - 2026-12-09

### Added
- **Board-Only Custom GitHub Repository Dropdown**: Creating a Direct Kanban Board on `/` now provides a searchable, outside-click-closing **GitHub Repository** custom dropdown (`None — Blank Kanban Board` by default, authorized GitHub App repos, or `Paste custom GitHub URL...`). Creating a Multi-Topic Workspace (`type: "topic"`) or creating a new Topic inside `/kanban/[boardId]` no longer asks for a GitHub URL.
- **Topic Edit, Delete & GitHub Linking Options**: Added `PATCH` and `DELETE /api/kanban/[id]/[topicId]`, `EditTopicDetailsModal`, and a `⋮` menu on every Topic card in `/kanban/[boardId]` (plus **Edit topic details** inside the board header `⋮` menu) to edit topic name, description, Open/Closed status, connect a GitHub repo, or delete a topic.
- **GitHub & Task Assignees Automatically Get Board Access**: Added `User.githubUsername` (synced from SSE Accounts SSO claims / public profile socials), auto-promoted GitHub issue assignees and Kanban task assignees to `BoardMember` editors, and updated `resolveBoardAccess`, `canEdit*`, and `GET /api/kanban` so assigned collaborators automatically have view/edit access and see the board on their `/` dashboard.
- **Custom Dropdown Everywhere**: Added reusable outside-click-closing `CustomDropdown` (`src/components/others/custom-dropdown.tsx`) replacing native `<select>` elements across Create Board, Task Milestones, Edit Topic, and GitHub Column Mapping, and replaced remaining native `confirm()` prompts with the custom delete confirmation modal.

### Fixed
- **Instant 3-Dots Popover Menus (Fixed 5–6s Delay & Missing Styles)**: Decoupled `GlobalSelectProvider` and `DeleteModalProvider` state into lightweight subscriber portals (`createPortal`) so opening any `⋮` menu or modal never re-renders the entire React tree, rewrote `MuiSelect`, `DeleteModel`, and `KanbanColumnMenu` in self-contained Tailwind CSS so they render properly on `/`, `/kanban/[boardId]`, and board views, and parallelized `GET /api/github/repos` with a 60-second client cache.
- **Adding/Removing Labels No Longer Closes the Task Drawer**: Replaced the fragile `window` click-away listener in `KanbanEdit` with a direct backdrop `onMouseDown` handler and guarded `Escape` inside text inputs and nested dialogs so clicking GitHub label chips, `×` remove buttons, or delete subtask buttons never closes the drawer.
- **React Rules of Hooks & UI Polish Fixes**: Fixed early-return hook order violations in `src/components/kanban/column/add.tsx` and `src/components/kanban/edit/comments.tsx`, fixed 100-second toast duration (`100000ms` → `3500ms`) in `Sonner.tsx`, fixed `window.screenX/Y` → `scrollX/Y` in `useWindowScroll.ts`, and removed debug `console.log` noise from `default-modal.tsx`.

## [2.5.1] - 2026-12-09

### Fixed
- **Subtask `403 Forbidden: read-only access` on GitHub-Linked Boards**:
  - Reconciled GitHub subtasks in-place during sync instead of deleting and recreating all `Subtask` rows with new MongoDB `_id`s.
  - Stripped extracted Markdown `- [ ]` / `- [x]` checklist lines from `description` in `parseGitHubIssueBody` so two-way writes never duplicate checklists on GitHub.
  - Flattened MongoDB permission lookups in `src/lib/board-access.ts` and separated `not_found` (`404`) from `forbidden` (`403`) in `/api/kanban/tasks/subtasks`, with automatic `taskId + matchTitle` healing if a subtask ID went stale.
  - Ignored self-triggered GitHub App `[bot]` webhook events in `POST /api/github/webhook` to prevent sync echo loops after Kanban edits.

## [2.5.0] - 2026-12-09

### Added
- **Create Board & Topic Directly from a GitHub Repository Link**: Paste any `https://github.com/owner/repo` URL (or pick an authorized repo) right inside the Create Board modal on `/` or Create Topic modal on `/kanban/[boardId]` to auto-fill board details, link the repo, and import all issues immediately. Supports both GitHub App installations (full two-way sync) and public repo URLs (instant read-only import with 1-click upgrade).
- **Full Two-Way GitHub Issue Feature Parity**:
  - **Repository Labels & Tags**: Added `GET /api/kanban/[id]/github/metadata` to load real GitHub label hex colors and quick-pick chips inside the task drawer, plus inline creation of new labels synced straight to GitHub.
  - **Start Date, End Date & Priority Sync**: Synced Start Date, End Date, and Priority cleanly inside a managed Markdown block in the GitHub issue body so schedule changes made in SSE Kanban show directly in GitHub and round-trip cleanly.
  - **Two-Way Subtasks (`- [ ]` / `- [x]`)**: GitHub Markdown task lists import as real Kanban subtasks, and creating, toggling, or deleting subtasks pushes updated checkboxes back to the GitHub issue via Next.js `after()`.
  - **Milestones & GitHub Assignees**: Added Milestone dropdown (auto-syncing due date) and GitHub collaborator Assignee chips inside the task Overview drawer, synced two-way with GitHub issues.
  - **Two-Way Comments & New Issue Creation**: Creating a new task on a two-way synced board automatically opens a GitHub issue; comments posted in SSE Kanban push to GitHub issues and GitHub comments import back without duplicates (including `issue_comment` webhook support).
- **Richer Task Cards**: Cards now display `GH #123` status badges, Milestone chips, label pills, and live subtask progress (`☑ done/total`).

## [2.4.0] - 2026-12-09

### Performance
- **Vercel Mumbai Region (`vercel.json`)**: Pinned Vercel Functions to `bom1` (Mumbai) to match the MongoDB Atlas Mumbai cluster and eliminate cross-region database latency.
- **Non-Blocking GitHub Two-Way Sync**: Wrapped `pushTaskChangeToGitHub` inside Next.js `after()` in `PATCH /api/kanban/tasks/update` and `POST /api/kanban/reorder` so responses return immediately after MongoDB saves.
- **Diffed & Batched Drag-and-Drop Reorder**: Slimmed `POST /api/kanban/reorder` payloads to IDs-only (`taskIds`), diffed against current positions, and batched only changed updates concurrently inside `db.$transaction([...])`.
- **Batched Incremental GitHub Sync**: Updated `syncGitHubIssuesForTopic` to run GitHub API + MongoDB lookups concurrently, use GitHub's `since` parameter for incremental syncs, bulk-insert new issues with `db.task.createMany`, and batch updates in concurrent chunks of 10.
- **Single-Query Write Permissions & Faster Board Load**: Added single-query `canEditTopic` / `canEditColumn` / `canEditTask` / `canEditSubtask` checks in `src/lib/board-access.ts`, parallelized access + topic loading in `GET /api/kanban/[id]/[topicId]`, and removed the redundant `getBoard()` fetch on initial board load.
- **Lightweight Real-Time Socket Deltas & In-Memory Patches**: Replaced full-board `columns` drag broadcasts with ~120-byte `IKanbanMoveDelta` payloads across `use-kanban-dnd.ts`, `use-kanban-data.ts`, and `socket-server/server.mjs`, and added entity payloads to `kanban:mutate` so remote clients patch Redux directly without full HTTP refetches.

## [2.3.0] - 2026-12-08

### Added
- **GitHub App Integration (1 Repo per Board/Topic)**: Added `GithubInstallation` and `GithubRepoLink` Prisma models, `src/lib/github-app.ts` (zero-dependency RS256 App JWT + installation token caching), and API routes (`/api/github/connect`, `/api/github/callback`, `/api/github/repos`, `/api/github/webhook`, `/api/kanban/[id]/github`, `/api/kanban/[id]/github/sync`).
- **Auto-Sync Issues on Board Open**: Linked topics automatically pull new and updated GitHub issues (excluding Pull Requests) when opened, throttled safely to once per 60 seconds, with a one-click **Sync Now** button in the board header and GitHub modal.
- **Two-Way Sync & Live Webhook Support**: Moving synced issue cards into or out of the configured Done column closes or reopens the issue on GitHub when two-way sync is enabled; `POST /api/github/webhook` verifies `X-Hub-Signature-256` for real-time `issues` and `installation` events.
- **GitHub Issue Badges**: Synced task cards and the Overview drawer show clickable `GH #123` open/closed badges linking directly to GitHub.
- **Privacy Policy (`/privacy`) & Terms & Conditions (`/terms`)**: Added full legal pages tailored to SSE Kanban, SSE Accounts SSO, public profiles, and GitHub App integration, with footer links on `/` and `/u/[username]`.

## [2.2.0] - 2026-12-08

### Added
- **Board Collaborators & Invites (`BoardMember` Prisma Model)**: Added `GET / POST / DELETE /api/kanban/[id]/members` to invite people by SSE Accounts `@username` or email, automatically link pending invites when they sign in via SSE Accounts SSO, and show invited boards directly on their `/` dashboard with an **Invited** badge.
- **Three-Dots Board Menu**: Added a `⋮` menu on both the Kanban board header and Home board cards to **Edit board details** (title, description, visibility), **Invite & manage people**, **Copy link**, visit **`/u/[username]`**, and **Delete board**.
- **Public User Kanban Profiles (`/u/[username]`)**: Added `GET /api/u/[username]` and `/u/[username]` pulling live profile data from SSE Accounts (`SSE_ACCOUNTS_URL/api/u/[username]`) and listing all **Public** boards owned by that username without requiring login.
- **Public & Unlisted Read-Only Access**: Public boards and Unlisted direct links now open without login in clean **View Only** mode; strictly the board owner and invited collaborators can edit columns, tasks, subtasks, likes, assignees, or comments (enforced in both UI and every `/api/kanban/**` API route).
- **Board-Scoped Assignee Picker with Inline Invite**: Clicking `+` on Assignee now loads the board owner and invited members and lets the owner invite and immediately assign new people directly from the popup.

### Fixed
- **Column Black Borders**: Fixed `.css-ul2ssc::before` in `src/style/kanban/topic.css` and `src/style/main.css` by setting `border: 1px solid transparent;` so Tailwind v4 preflight no longer renders black lines around Kanban columns.
- **Assignee `+` Client-Side Exception**: Moved Redux `<Provider store={store}>` into root `src/app/layout.tsx` above `ModalProvider` so modal portals like `AssigneePopup` have Redux context access instead of crashing on open.

## [2.1.0] - 2026-12-08

### Added
- **Persisted Subtasks (`Subtask` Prisma Model & API)**: Added `POST`, `PATCH`, and `DELETE` endpoints at `/api/kanban/tasks/subtasks`, an inline subtask input box (`Write a subtask & press Enter...`), delete buttons, a live progress bar, and a live `Subtasks (n)` tab counter.
- **Real Workspace Assignees**: Added `GET /api/kanban/users` and `POST /api/kanban/tasks/assignee` to load real MongoDB users and toggle task assignments live inside the Contacts modal.
- **Task Likes Persistence**: Wired the task drawer Like button to `GET` and `POST /api/kanban/tasks/like` with live card like-count updates and Socket.IO broadcast.
- **Task Status Switcher & 3-Dot Actions Menu**: Enabled moving tasks between columns from the drawer status dropdown (`PATCH /api/kanban/tasks/update`) and wired the 3-dot menu to **Mark as complete / Reopen**, **Duplicate task** (`POST /api/kanban/tasks/duplicate`), **Copy board link**, and **Delete task**.
- **Column Rename Persistence**: Added `PATCH /api/kanban/columns/update` and connected inline column title editing to MongoDB, Redux, and Socket.IO sync.
- **Always-Visible Labels Input Box**: Enabled typing directly into the inline `+ Add label` chip box (pressing Enter or comma to create pills), editing labels inline, and removing labels with `×` or Backspace.
- **Attachment Lightbox & Comment Enhancements**: Clicking task attachment thumbnails now opens the Lightbox viewer; wired the comment box paperclip button to image upload and added an empty state for comments.
- **Board Navigation Back Button**: Added a compact back button to `/` inside the Kanban board header.

### Changed
- **Mobile Navbar Layout**: Redesigned the top header on `/` into a clean single-row responsive bar with compact mobile `Live`/`Offline` and `Sign in` controls.
- **Auto-Save Flush**: Keyed task overview state by task ID, reduced auto-save debounce to 800 ms, and flushed unsaved edits automatically when closing the drawer.
- **Avatar Initials Fallbacks**: Added styled initials badges across task cards, reporter, assignees, comments, and Contacts popup when a user has no profile image.

### Fixed
- **Mobile Contacts Overflow**: Fixed email text overlapping the **Assign / Assigned** buttons on mobile screens using `min-width: 0` truncation and `flex-shrink: 0` actions.
- **Popover & Menu Clipping**: Replaced hardcoded `top: 54px` and `window.screenX/screenY` offsets in `GlobalSelect` and `KanbanColumnMenu` with viewport-clamped positioning and attached the missing `menuRef`.
- **Add Task UX**: Auto-focused the inline Add Task input and prevented creating blank tasks.
- **Labels Visibility Bug**: Removed the `labels.length > 0` guard that hid the label creator when a task had no labels yet.

## [2.0.3] - 2026-12-08

### Added
- **Tailwind CSS v4 Setup**: Added `src/app/globals.css` with `@import "tailwindcss";` and Kanban theme tokens (`Barlow`, `Public Sans`, `#00a76f`, `#1c252e`, `#637381`, `#f4f6f8`), plus `src/app/not-found.tsx`.
- **Isolated Board Styles**: Moved legacy `src/style/main.css` into `src/app/kanban/[boardId]/[topicId]/layout.tsx` so MUI/Emotion sheets load only on the Kanban board view.

### Changed
- Converted Home (`/`), Multi-Topic Board (`/kanban/[boardId]`), and error screens (`404`, `500`, `403`, `401`) to pure Tailwind CSS utilities.
- Cleaned `src/app/kanban/layout.tsx` to wrap only the Redux `Provider` without duplicating `Sonner` or global stylesheets.

### Removed
- Removed 1.15 MB (69.4%) of unused and replaced CSS: `src/components/error/*`, `maplibregl.css`, `apexcharts.css`, `view.css`, `task/index.css`, `home.css`, `404/index.css`, and `500/index.css`.

## [2.0.2] - 2026-12-08

### Fixed
- **SSE Accounts OAuth Token Exchange (`token_exchange_failed`)**: Switched `/api/auth/callback/sse` to strictly use `Authorization: Basic` (`client_secret_basic`) per RFC 6749 §2.3 instead of combining header and body credentials.
- Stored the exact `redirectUri` inside the signed OAuth state cookie and surfaced upstream OAuth error details in the sign-in error banner.

## [2.0.1] - 2026-12-08

### Fixed
- Removed stale `@import "./auth.css";` from `src/style/main.css` that broke Turbopack builds.
- Tightened `socket.io-client` `io()` call typing in `src/lib/socket.ts` for strict TypeScript builds.
- Excluded standalone `socket-server/` and `scripts/` folders from `tsconfig.json`.

## [2.0.0] - 2026-12-08

### Added
- **SSE Accounts OAuth 2.1 / OIDC SSO**: Added PKCE (`S256`) login, callback, session, and logout routes (`/api/auth/login`, `/api/auth/callback/sse`, `/api/auth/session`, `/api/auth/logout`) backed by HMAC-SHA256 signed HTTP-only cookies and Prisma user upsert.
- **Kanban Home & Workspace Hub (`/`)**: Created a Minimal-matched landing hero and signed-in boards dashboard with search, filters, board creation modal, and **Delete All Boards** (`DELETE /api/kanban` + `npm run clear-boards` CLI script).
- **Standalone Render Socket.IO Backend (`socket-server/`)**: Extracted real-time sync out of Next.js into a dedicated Node service with `render.yaml`, `GET /health` endpoint, signed SSE socket token verification, `connectionStateRecovery`, room presence, 20-second auto-expiring drag locks, throttled drag previews, and live CRUD broadcasts.
- **Multi-Topic Board Hub (`/kanban/[boardId]`)**: Implemented topic listing and creation for multi-topic workspaces.

### Changed
- Updated all `/api/kanban/**` routes and `proxy.ts` to authenticate against SSE Accounts SSO sessions.
- Replaced hardcoded LAN Axios URL with same-origin browser / env-based server routing (`src/lib/axios.ts`).

### Removed
- Removed local `better-auth` dependency, `/auth/login`, `/auth/register`, `src/components/auth/*`, `src/style/auth.css`, `/api/auth/[...all]`, and Better Auth Prisma models.
- Removed legacy Next.js Pages Router Socket.IO handler (`src/pages/api/socket.ts`) and unused `fs` import in `src/store/slice/kanban.ts`.
