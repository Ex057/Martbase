# UI Enhancements Plan — Standardise Custom Admin Surfaces

**Date:** 2026-12-02
**Scope:** Flatten and unify the custom admin UI across every top-level nav and sub-nav. Based on a live Playwright audit of the running instance at `http://127.0.0.1:8088/superset/welcome/`.
**Explicit non-goals:** No chart-rendering changes, no visualisation internals, no business-logic refactors, no feature additions. This plan removes visual noise and standardises layouts only.

> *AI-styled* in this document = decorative surfaces that look template-generated: status chips everywhere, verbose helper paragraphs, nested cards with soft shadows, descriptive banners, redundant secondary headers, custom chrome that differs page-to-page for no functional reason. The goal is a flat, consistent admin UI where every page follows the same rules.

---

## 1. Live navigation map (captured 2026-12-02)

| Top-level | Type | Sub-items |
|---|---|---|
| **Home** | Link | `/superset/welcome/` |
| **Dashboards** | Dropdown + link | `/dashboard/list/` + every dashboard title (12 at audit time) |
| **Charts** | Link | `/chart/list/` |
| **Datasets** | Link | `/tablemodelview/list/` |
| **Data** | Dropdown | **DHIS2 hub** — not a duplicate of Datasets. Contains: DHIS2 Health, Staged Datasets, DHIS2 SQL Workspace, Download Datasets, Local Metadata, Sync History, DHIS2 Instances (admin), Staging Engine, Database Connections, SQL Lab. |
| **Dynamic Pages** | Dropdown | Admin Dashboard (`/superset/cms/`), Page Studio (`?tab=studio`), Menu Manager (`?tab=menus`), Portal Settings (`?tab=portal`) |
| **AI Management** | Link | `/superset/ai-management/` (**empty route today — renders nothing**) |
| **flask-debug** | Status chip | shown always; should hide in prod |

### Hidden sub-nav inside CMS
`/superset/cms/` also carries a secondary green header with its own tab bar: **Overview · Pages · Studio · Media · Settings** plus a further sub-row on Settings: **Portal · Menus · Themes · Templates · Styles**. These tabs are not represented in the global nav — they live inside the CMS shell only.

---

## 2. Current state — per-page audit

Numbers come from the Playwright DOM counts at audit time. `tabs` = Ant tabs, `cards` = `.ant-card`, `colls` = `.ant-collapse-header`, `pills` = `.ant-tag`, `descs` = descriptive paragraphs ≥ 40 chars, `hdrs` = `h1/h2/h3`, `btns` = visible buttons.

| Page | tabs | cards | colls | pills | descs | hdrs | btns | Layout family |
|---|---|---|---|---|---|---|---|---|
| `welcome` | 0 | 10 | 4 | 6 | 0 | 0 | 14 | Collapsible sections + tile grid |
| `dashboard/list` | 0 | 11 | 0 | 12 | 0 | 0 | 15 | ListView (filter bar + grid/list toggle) |
| `chart/list` | 0 | 25 | 0 | 1 | 0 | 0 | 29 | ListView |
| `tablemodelview/list` | 0 | 0 | 0 | 26 | 0 | 0 | 10 | ListView (rows only) |
| `databaseview/list` | 0 | 0 | 0 | 1 | 0 | 0 | 5 | ListView (rows only) |
| `superset/cms/` | 0 | 0 | 1 | 1 | 1 | 1 | 7 | Custom green header + KPI tiles |
| `superset/cms/?tab=studio` | 0 | 0 | 1 | 10 | **17** | **16** | **207** | Custom composer (page builder) |
| `superset/cms/?tab=menus` | 0 | 0 | 0 | 1 | 1 | 3 | 33 | Custom nested form |
| `superset/cms/?tab=portal` | 0 | 0 | 0 | 1 | 1 | 2 | 14 | Flat settings form (~60 fields) |
| `superset/ai-management/` | 0 | 0 | 0 | 0 | 0 | 0 | 0 | Empty route |

Three inconsistencies stand out:
1. **Welcome vs ListView pages** render the same data (dashboards, charts) with totally different chrome.
2. **CMS pages** use a green secondary header + their own tab rows — no other surface does this.
3. **AI Management** points to an empty route today — dead link in the nav.

---

## 3. Standard layout spec (every page must follow)

Every admin page MUST use these layers in this order:

```
┌─ GLOBAL NAV (shared) ────────────────────────────────────────┐
│ Logo · Home · Dashboards · Charts · Datasets · Data · More ▾ │
└──────────────────────────────────────────────────────────────┘
┌─ PAGE HEADER ────────────────────────────────────────────────┐
│ Page title       …empty flex…    primary action, secondary ⋮ │
└──────────────────────────────────────────────────────────────┘
┌─ FILTER / TOOLBAR (only for list surfaces) ──────────────────┐
│ [Search] [Status ▾] [Sort ▾]                 [More filters…] │
└──────────────────────────────────────────────────────────────┘
┌─ CONTENT ────────────────────────────────────────────────────┐
│ Either a list/table (default) OR a tile grid.                │
│ Never both. User can toggle in the page header kebab.        │
└──────────────────────────────────────────────────────────────┘
┌─ FOOTER (only when it carries real action) ──────────────────┐
│ e.g. pagination, Save Settings button for forms.             │
└──────────────────────────────────────────────────────────────┘
```

### Rules

**R1 — Single page header.** One page title at the top, in H1 weight. No secondary green/blue banner strips. No duplicated breadcrumbs ("Portal Administration > CMS Pages"). CMS's two-header structure must collapse into one.

**R2 — Essential filters only.** Visible filter bar carries at most four controls: `Search`, `Status`, `Owner` (if applicable), `Sort`. Everything else lives behind one `More filters` disclosure.

**R3 — No status chips on tiles / cards.** `Published` / `Draft` / `Virtual` / `Physical` chips add zero value on navigation surfaces — the state is either a column in list view or in the kebab menu. Chips only survive where the state drives a user decision (e.g. inside the detail modal).

**R4 — One descriptive sentence per page, max.** Section descriptions move into `(i)` tooltips on the section header. Numbered-step chrome (① ② ③) is forbidden.

**R5 — No hover-shadow cards for list surfaces.** Dashboards / Charts / Datasets default to rows with a subtle hover background. Card-view stays as a `⋮` menu option.

**R6 — Shared action placement.** Primary create action always top-right (`+ Dashboard`, `+ Chart`, etc.). Bulk actions always behind a kebab, not always-visible chrome.

**R7 — CMS sub-tabs use the shared tab component.** The green header strip is removed; CMS tabs render as a single Ant tab bar under the page header, identical to how other multi-tab pages look.

**R8 — Forms group fields by concern.** Portal Settings today is 60 fields in a flat list. It must be grouped: *Branding* (title, logo, colors), *Welcome* (title, body), *Behaviour* (defaults, redirects), *Advanced* (SQL, debug). Collapsible groups, first group expanded.

**R9 — Empty routes get a placeholder.** AI Management today renders nothing. Either it ships a real page or the nav entry is hidden until it does.

**R10 — Debug chip is dev-only.** `flask-debug` chip hides unless `FLASK_DEBUG=1` at runtime.

---

## 4. Per-page remediation (what each page needs)

### 4.1 Home — `/superset/welcome/`
- Collapse the three accordion sections (Recents / Dashboards / Charts / Saved queries) into one unified `Favorite · Mine · Recent · All` tab control at the top.
- Drop the Published/Draft chips on tiles.
- Replace per-tile "Modified N hours ago" with a column in the detail hover (tooltip).
- Hide Saved Queries section entirely when the user has none.
- Remove per-section `View All »` link — the top nav already carries the anchors.
- **Lift:** 1 day. **Files:** `superset-frontend/src/features/home/*`

### 4.2 Dashboards — `/dashboard/list/`
- Collapse 7 filters → **Name · Status · Sort** visible, rest behind `More filters`.
- Default to list view. Card view stays behind the kebab.
- Drop Published/Draft chip from card tiles.
- Drop the always-visible `Bulk select` button; move to the kebab.
- **Lift:** 1.5 days. **Files:** `src/pages/DashboardList/*`

### 4.3 Charts — `/chart/list/`
- Collapse 9 filters → **Name · Type · Dataset · Sort** visible; rest behind `More filters`.
- Default to list view. Columns: Name · Type · Dataset · Modified · Kebab.
- Remove hover-shadow cards; flat rows.
- **Lift:** 1 day. **Files:** `src/pages/ChartList/*`

### 4.4 Datasets — `/tablemodelview/list/`
- Drop Physical/Virtual chip (duplicates the Type column).
- Collapse 6-icon action column → Edit + Delete + kebab for the rest (Preview, Explore, Export, History).
- Filter bar: **Name · Database · Type · Sort** visible.
- **Lift:** 0.5 day. **Files:** `src/pages/DatasetList/*`

### 4.5 Data — DHIS2 hub (dropdown)
Data is already distinct from Datasets — it hosts the DHIS2 admin surfaces plus SQL Lab. 10+ entries today.

**Trim / standardise, don't replace:**
- Group the dropdown by concern so users don't scan a 10-row list:
  - *DHIS2 admin* — Health, Instances (admin), Staged Datasets, Local Metadata, Sync History, Download Datasets, Staging Engine
  - *Workspace* — DHIS2 SQL Workspace, SQL Lab
  - *Connections* — Database Connections
- Each group gets a non-clickable header in the dropdown.
- Standardise every landing page the dropdown points to against §3 — one page header, one filter bar, no secondary green chrome.
- **Lift:** 1 day (dropdown grouping) + ~0.5 day per landing page × 10 pages = 6 days total. Split: dropdown grouping in Week 2; per-page polish folded into Week 2–3 as individual commits.
- **Files:** `src/components/Menu/Menu.tsx` + each `superset/dhis2/*` view template.

### 4.6 Dynamic Pages — `/superset/cms/`
Currently the heaviest UI debt. All four sub-tabs (Admin / Studio / Menus / Portal) share a green secondary header + their own custom tab rows.

**Standardise to the shared layout:**
- Drop the green header strip (`Portal Administration / CMS Pages / Back to Pages / New Page / Duplicate / etc.`). Replace with one plain page header carrying the current tab's title and one primary action button.
- Replace the two-row CMS tab bar with a single Ant tab bar under the page header. Tabs: **Overview · Pages · Studio · Media · Settings**.
- Settings sub-tabs (**Portal · Menus · Themes · Templates · Styles**) render as secondary tabs INSIDE the Settings tab panel, using the same Ant tab component.
- **Overview** today has a `Dynamic Pages Guide` collapsible + 10 KPI tiles. Keep the tiles (useful) but drop the guide (redundant).
- **Studio** has 207 buttons + 16 headers + 17 description paragraphs. That page is a page-builder — many of those are intentional (toolbar actions). Still:
  - Collapse the toolbar's 10 pills into a single `Status ▾` dropdown.
  - Move descriptive paragraphs into `(i)` tooltips.
  - Section headers reduce from 16 → 6 (left sidebar: Library, Content, Preview; right sidebar: Design, Content, Properties).
- **Menus** form uses nested per-item cards today. Replace with a sortable list: each menu item is one row (Label · Type · URL · Visibility · 🗑). Add/remove via inline buttons, not nested panels.
- **Portal** has ~60 fields flat. Group per **R8**:
  - Branding (title, subtitle, favicon, color palette, font family, body size)
  - Welcome (greeting, body, login button, redirect)
  - Behaviour (empty page message, dashboard labels, loading label)
  - Advanced (custom CSS, theme toggle, authenticated home)
- **Lift:** 4 days (biggest chunk). **Files:** `src/pages/CMS/*`, probably needs its own PR.

### 4.7 AI Management — `/superset/ai-management/`
- Currently renders nothing. Either ship a page or hide the nav entry.
- Placeholder (recommended): a single tile grid showing *Insights Status*, *Training Examples*, *Evaluation Runs* with counts and an *Open* link each. No forms, no composer. Builds on `superset/ai_insights/*` already present in the backend.
- **Lift:** 1.5 days. **Files:** new `src/pages/AIManagement/*`

### 4.8 Global nav
- Hide `flask-debug` chip unless `FLASK_DEBUG=1`.
- Keep the final top-level set exactly as today: **Home · Dashboards · Charts · Datasets · Data · Dynamic Pages · AI Management**. Datasets and Data are different (per §4.4 and §4.5) and stay distinct.
- Prune the Dashboards dropdown to **All Dashboards + Favourites (top 3) + Recent (top 3)** — currently lists every dashboard in the system and overflows on long lists.
- Group the Data dropdown per §4.5 so its 10+ entries read as three concerns, not one long list.
- **Lift:** 0.5 day. **Files:** `src/components/Menu/Menu.tsx`

---

## 5. What stays untouched (explicit non-regression promise)

- Chart rendering — all 36 plugins + the Data Variables / Options Composer / Vocabulary work shipped in PRs #183 and #184.
- Dashboard viewer chrome — native filters, cross-filters, filter bar orientation.
- Create / Update / Save flows — no change to form submission paths.
- Role / permission gates — security surfaces out of scope.
- URL routes, Redux action shapes, keyboard shortcuts — unchanged.
- Chart Explore editor (its own plan under §4 of the earlier doc).

---

## 6. Execution sequence

| Week | Scope | Lift (days) |
|---|---|---|
| Week 1 | §3 shared layout kit + §4.1 Home + §4.2 Dashboards | 4 |
| Week 2 | §4.3 Charts + §4.4 Datasets + §4.5 Data (new landing) + §4.8 Nav | 3 |
| Week 3 | §4.6 Dynamic Pages / CMS (full rewrite) | 4 |
| Week 4 | §4.7 AI Management + QA/regression pass | 3 |

Total: ~14 days. Each §4.x can ship independently behind the `UI_CLEAN_MODE` feature flag.

---

## 7. Non-regression contract

Every change must:
1. Leave every current user action reachable — no feature removed without an explicit replacement path.
2. Preserve URL routes and route params (deep links keep working).
3. Preserve Redux action shapes and keyboard shortcuts.
4. Pass existing Cypress + Jest suites unmodified.
5. Ship behind the `UI_CLEAN_MODE` flag with a per-deployment kill-switch.
6. Verified via a Playwright before/after screenshot diff for each of the 10 pages in §2.

---

## 8. Shared layout kit (deliverable before §4 starts)

Build once in `src/components/StandardPage/`:

```tsx
<StandardPage
  title="Dashboards"
  primaryAction={{label: '+ Dashboard', onClick: ...}}
  overflowActions={[{label: 'Bulk select', ...}, {label: 'Export', ...}]}
  filters={<DashboardFilters/>}
  more={<DashboardMoreFilters/>}
>
  {view === 'list' ? <DashboardTable/> : <DashboardGrid/>}
</StandardPage>
```

- One `<PageHeader>` component (title + primary + overflow).
- One `<FilterBar>` component (essentials + more disclosure).
- One `<ViewToggle>` for list/grid.
- Shared spacing (`sizeUnit * 4` between header and filter bar, `sizeUnit * 3` between filter bar and content).

Every page in §4 wraps its content in `<StandardPage>`. CMS sub-tabs pass `inheritHeader` so the sub-tab panels reuse the page header instead of growing a second one.

---

## 9. Resolved product decisions (2026-12-02)

1. **Keep the Welcome page.** Recents + quick tiles have real value; just trim per §4.1.
2. **AI Management → ship the placeholder.** A KPI tile grid (Insights count, Training Examples count, Evaluation Runs count) with Open links. Backend `superset/ai_insights/*` already carries the data; no new backend work required.
3. **Dashboards dropdown → truncate.** Show `All Dashboards` + top 3 favourites + top 3 recently viewed. Overflow (12+ dashboards) hidden behind "View all".
4. **Dynamic Pages / CMS → phase 1 only this round.** Standardise the header + outer tab strip in Weeks 1–2. Full sub-tab flatten (Studio, Menus, Portal grouping) ships as its own PR in Week 3.
5. **`UI_CLEAN_MODE` is deployment-wide.** Boolean feature flag in `superset_config.py`. No user preference storage yet — simpler to roll out and revert.
6. **No — Datasets and Data are different, both stay.** Datasets is the Superset table/dataset registry at `/tablemodelview/list/`. Data is the DHIS2 hub dropdown (Health, Instances, Staged Datasets, Download, Sync History, DHIS2 SQL Workspace, Local Metadata, Staging Engine, Database Connections, SQL Lab). Plan now covers tidying + grouping the Data dropdown (§4.5) rather than consolidating entries.
