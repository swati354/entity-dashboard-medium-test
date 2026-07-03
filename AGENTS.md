# System Users Dashboard — AGENTS.md

## Overview

A UiPath Coded Web App that provides a browseable dashboard for the **System Users** Data Fabric entity (`dcf3bd15-011f-f011-8b3d-6045bd048d97`). It shows every Automation Cloud user and group that has ever had roles assigned or accessed Data Service, with sortable columns, a text search, expandable row details, and full server-side pagination.

## Tech Stack

- **React 18** + **TypeScript** (Vite scaffold)
- **Tailwind CSS** — utility-first styling
- **@uipath/uipath-typescript** — UiPath SDK (PKCE OAuth, Data Fabric `Entities` service)
- **Vite** with `@uipath/coded-apps-dev` plugin (injects `uipath:*` meta tags at dev time)

## Features

- Schema-driven table — columns are read from the entity's field list at runtime, not hardcoded
- Domain fields shown by default; audit fields (`CreateTime`, `UpdateTime`, `CreatedBy`, etc.) toggled via checkbox
- Sortable columns (ascending / descending) with visual indicator
- Text search across all `STRING`/`MULTILINE_TEXT` fields, debounced 400 ms
- Expandable row → detail card showing every field including `Id`
- Server-side pagination (page size 25) with first / prev / page counter / next / last controls and "Showing X–Y of Z" summary
- Total record count badge in the header
- Skeleton loading rows on initial load; spinner on refresh
- Error boundary with retry button

## Project Structure

```
src/
  App.tsx                         — AuthProvider + SignInGate; mounts SystemUsersDashboard
  components/
    SystemUsersDashboard.tsx      — main dashboard component (schema fetch, data fetch, table, pagination)
  hooks/
    useAuth.tsx                   — PKCE OAuth hook (provided by scaffold, not modified)
AGENTS.md
uipath.json                       — client ID, scopes, org, tenant, base URL (injected by platform)
vite.config.ts                    — base: './', path-browserify alias, global: 'globalThis'
```

## Data & Integrations

| Source | Detail |
|--------|--------|
| Data Fabric entity | `System Users` — id `dcf3bd15-011f-f011-8b3d-6045bd048d97` |
| SDK service | `Entities` from `@uipath/uipath-typescript/entities` |
| Schema call | `entities.getById(ENTITY_ID)` — reads `fields[]` to build column list |
| Data call | `entity.queryRecords({ pageSize, jumpToPage, sortOptions?, filterGroup? })` |
| Auth | PKCE OAuth via `useAuth()` hook; scopes include `DataFabric.Schema.Read`, `DataFabric.Data.Read` |

State management is local React `useState` — no external store.

## Conventions

- **Subpath imports only** — e.g. `from '@uipath/uipath-typescript/entities'`, never from the package root.
- **Constructor DI** — `new Entities(sdk)` inside `useMemo(() => ..., [sdk])`.
- **`jumpToPage` pagination** — entity service supports page-jump; cursor-loop not needed here.
- **Audit field set** — `CreateTime`, `UpdateTime`, `CreatedBy`, `UpdatedBy`, `RecordOwner` are filtered out of the default view but shown when "Show audit fields" is checked.
- **Text overflow** — every `<td>` uses `max-w-[220px] truncate` + `title` tooltip; flex parents carry `min-w-0`.
- **No hardcoded IDs in UI** — entity id is a module constant; all field names are read from the schema at runtime.
- Tailwind only; no CSS modules or inline styles.

## Changelog

### 2026-07-03 — Initial build

Built the System Users dashboard from scratch on top of the UiPath Coded Web App scaffold. Implemented schema-driven table rendering, server-side sort/filter/pagination via the Data Fabric `Entities` SDK, expandable row detail cards, audit-field toggle, and a debounced text search. 183 records confirmed loading in the preview.