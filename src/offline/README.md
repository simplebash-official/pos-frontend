# src/offline — DO NOT DELETE

This directory used to hold a full offline-first sync engine (IndexedDB
mirrors of every backend resource, a durable write outbox, conflict
resolution). That engine was removed — the app now reads and writes the
backend directly via `apiClient` + TanStack Query, like any ordinary web app.

**What's left here is deliberate, not leftover.** It's kept as
infrastructure for a possible future non-sync local-storage feature, and
some of it (`ConnectivityMonitor`) is still actively used today:

- `db/schema.ts` — the `OfflineDb` Dexie class and `db` singleton. Real
  table today: `statsCache` (dashboard-KPI last-known-value cache, written
  by `src/shared/hooks/useModuleStats.ts`).
- `db/maintenance.ts` — `estimateStorage`/`requestPersistentStorage`,
  generic browser storage-quota helpers.
- `connectivity/` — `ConnectivityMonitor`, started by
  `src/app/components/ConnectionWatcher.tsx`, which also tells the person
  when the connection is lost. It feeds TanStack Query's `onlineManager` via
  `connectivity/onlineManagerBridge.ts`, which `src/app/providers.tsx`
  imports for its side effect.
- `react/useLiveQuery.ts` — a generic Dexie `liveQuery` → React hook, used
  by `useModuleStats`.

`estimateStorage` and `requestPersistentStorage` (`db/maintenance.ts`) are
generic browser storage helpers with no caller at present.

See this frontend's root `CLAUDE.md`, "Local database", for the full picture.
