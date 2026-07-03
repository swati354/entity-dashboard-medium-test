import { useState, useEffect, useMemo, useCallback, Fragment } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Entities, LogicalOperator, QueryFilterOperator } from '@uipath/uipath-typescript/entities';
import type {
  EntityGetResponse,
  EntityRecord,
  EntityQueryRecordsOptions,
} from '@uipath/uipath-typescript/entities';
import type { PaginatedResponse } from '@uipath/uipath-typescript/core';

const ENTITY_ID = 'dcf3bd15-011f-f011-8b3d-6045bd048d97';
const PAGE_SIZE = 25;
const AUDIT_NAMES = new Set(['CreateTime', 'UpdateTime', 'CreatedBy', 'UpdatedBy', 'RecordOwner']);

interface SchemaField {
  name: string;
  displayName?: string;
  fieldDataType?: { name: string };
}

function fmtValue(v: unknown): string {
  if (v == null) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
      try { return new Date(v).toLocaleString(); } catch { /**/ }
    }
    return v || '—';
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function fmtLabel(s: string): string {
  return s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
}

export function SystemUsersDashboard() {
  const { sdk, logout } = useAuth();
  const entities = useMemo(() => new Entities(sdk), [sdk]);

  const [entity, setEntity] = useState<EntityGetResponse | null>(null);
  const [records, setRecords] = useState<EntityRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingSchema, setLoadingSchema] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDesc, setSortDesc] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setActiveSearch(search); setCurrentPage(1); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    entities.getById(ENTITY_ID)
      .then(e => { setEntity(e); setLoadingSchema(false); })
      .catch((err: Error) => { setError(err.message ?? String(err)); setLoadingSchema(false); });
  }, [entities]);

  const schemaFields = useMemo((): SchemaField[] =>
    ((entity as unknown as { fields?: SchemaField[] })?.fields ?? []), [entity]);

  const domainFields = useMemo(() =>
    schemaFields.filter(f => !AUDIT_NAMES.has(f.name) && f.name !== 'Id'), [schemaFields]);

  const auditFields = useMemo(() =>
    schemaFields.filter(f => AUDIT_NAMES.has(f.name)), [schemaFields]);

  const allDetailFields = useMemo(() =>
    schemaFields.filter(f => f.name !== 'Id'), [schemaFields]);

  const tableFields = useMemo(() => {
    if (domainFields.length === 0) return auditFields;
    return showAudit ? [...domainFields, ...auditFields] : domainFields;
  }, [domainFields, auditFields, showAudit]);

  const searchableFields = useMemo(() =>
    domainFields
      .filter(f => f.fieldDataType?.name === 'STRING' || f.fieldDataType?.name === 'MULTILINE_TEXT')
      .map(f => f.name),
    [domainFields]);

  const loadPage = useCallback(async (page: number, q: string, sf: string | null, sd: boolean) => {
    if (!entity) return;
    setLoadingData(true);
    try {
      const opts: EntityQueryRecordsOptions & { pageSize: number; jumpToPage: number } = {
        pageSize: PAGE_SIZE,
        jumpToPage: page,
      };
      if (sf) opts.sortOptions = [{ fieldName: sf, isDescending: sd }];
      if (q && searchableFields.length > 0) {
        opts.filterGroup = {
          logicalOperator: LogicalOperator.Or,
          queryFilters: searchableFields.map(fn => ({
            fieldName: fn, operator: QueryFilterOperator.Contains, value: q,
          })),
        };
      }
      const entityWithMethods = entity as unknown as {
        queryRecords(o: typeof opts): Promise<PaginatedResponse<EntityRecord>>;
      };
      const res = await entityWithMethods.queryRecords(opts);
      setRecords(res.items);
      setTotalCount(res.totalCount ?? 0);
      setTotalPages(res.totalPages ?? Math.max(Math.ceil((res.totalCount ?? 0) / PAGE_SIZE), 1));
    } catch (err: unknown) {
      setError((err as Error).message ?? String(err));
    } finally {
      setLoadingData(false);
    }
  }, [entity, searchableFields]);

  useEffect(() => {
    loadPage(currentPage, activeSearch, sortField, sortDesc);
  }, [loadPage, currentPage, activeSearch, sortField, sortDesc]);

  const toggleSort = (field: string) => {
    if (sortField === field) setSortDesc(d => !d);
    else { setSortField(field); setSortDesc(false); }
    setCurrentPage(1);
  };

  const start = (currentPage - 1) * PAGE_SIZE + 1;
  const end = Math.min(currentPage * PAGE_SIZE, totalCount);
  const colSpan = Math.max(tableFields.length, 1) + 1;

  if (loadingSchema) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="mt-3 text-sm text-gray-500">Loading schema…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <div className="max-w-sm rounded-xl border border-red-200 bg-white p-6 text-center shadow">
          <p className="font-medium text-red-700">Unable to load data</p>
          <p className="mt-1 text-sm text-gray-500">{error}</p>
          <button
            type="button"
            onClick={() => { setError(null); setLoadingSchema(true); }}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-screen-xl items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold text-gray-900">System Users</h1>
            <p className="truncate text-sm text-gray-500">
              Automation Cloud users &amp; groups — role assignments and Data Service access
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <div className="rounded-lg bg-blue-50 px-4 py-2 text-center">
              <p className="text-xl font-bold text-blue-700">{totalCount.toLocaleString()}</p>
              <p className="text-xs font-medium text-blue-500">Records</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="text-sm text-gray-400 hover:text-gray-700 underline"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-screen-xl px-6 py-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1 max-w-sm">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder={
                searchableFields.length
                  ? `Search by ${searchableFields.slice(0, 2).map(fmtLabel).join(', ')}…`
                  : 'No searchable text fields'
              }
              value={search}
              onChange={e => setSearch(e.target.value)}
              disabled={!searchableFields.length}
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-4 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-60"
            />
          </div>
          {domainFields.length > 0 && (
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={showAudit}
                onChange={e => setShowAudit(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Show audit fields
            </label>
          )}
          <button
            type="button"
            onClick={() => loadPage(currentPage, activeSearch, sortField, sortDesc)}
            disabled={loadingData}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <svg
              className={`h-4 w-4 ${loadingData ? 'animate-spin' : ''}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {tableFields.map(f => (
                    <th
                      key={f.name}
                      onClick={() => toggleSort(f.name)}
                      className="cursor-pointer select-none whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 hover:bg-gray-100"
                    >
                      <div className="flex items-center gap-1">
                        <span className="truncate">{f.displayName ?? fmtLabel(f.name)}</span>
                        <span className={`text-xs ${sortField === f.name ? 'text-blue-500' : 'text-gray-300'}`}>
                          {sortField === f.name ? (sortDesc ? '↓' : '↑') : '↕'}
                        </span>
                      </div>
                    </th>
                  ))}
                  {tableFields.length === 0 && (
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Record
                    </th>
                  )}
                  <th className="w-10 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {loadingData && records.length === 0
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {Array.from({ length: colSpan }).map((_, j) => (
                          <td key={j} className="px-4 py-3">
                            <div className="h-4 rounded bg-gray-100" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : records.length === 0
                    ? (
                      <tr>
                        <td colSpan={colSpan} className="px-4 py-14 text-center text-sm text-gray-400">
                          {activeSearch ? `No results for "${activeSearch}".` : 'No records found.'}
                        </td>
                      </tr>
                    )
                    : records.map(record => {
                        const id = String(record['Id'] ?? record['id'] ?? Math.random());
                        const expanded = expandedId === id;
                        return (
                          <Fragment key={id}>
                            <tr
                              onClick={() => setExpandedId(expanded ? null : id)}
                              className={`cursor-pointer transition-colors hover:bg-blue-50 ${expanded ? 'bg-blue-50' : ''}`}
                            >
                              {tableFields.length > 0
                                ? tableFields.map(f => {
                                    const val = fmtValue(record[f.name]);
                                    return (
                                      <td key={f.name} className="max-w-[220px] px-4 py-3">
                                        <div
                                          className="min-w-0 truncate text-sm text-gray-700"
                                          title={val !== '—' ? val : undefined}
                                        >
                                          {val === '—'
                                            ? <span className="text-gray-300 italic text-xs">—</span>
                                            : val}
                                        </div>
                                      </td>
                                    );
                                  })
                                : (
                                  <td className="px-4 py-3 font-mono text-sm text-gray-500">{id}</td>
                                )
                              }
                              <td className="px-3 py-3 text-center text-gray-400">
                                <svg
                                  className={`inline-block h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                                  fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                >
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                              </td>
                            </tr>
                            {expanded && (
                              <tr className="bg-blue-50/40">
                                <td colSpan={colSpan} className="px-6 py-4">
                                  <div className="rounded-lg border border-blue-100 bg-white p-4">
                                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                                      All Fields
                                    </h3>
                                    <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
                                      <div className="min-w-0">
                                        <dt className="text-xs text-gray-400">ID</dt>
                                        <dd className="mt-0.5 truncate font-mono text-xs text-gray-700" title={id}>
                                          {id}
                                        </dd>
                                      </div>
                                      {allDetailFields.map(f => {
                                        const val = fmtValue(record[f.name]);
                                        return (
                                          <div key={f.name} className="min-w-0">
                                            <dt className="text-xs text-gray-400">
                                              {f.displayName ?? fmtLabel(f.name)}
                                            </dt>
                                            <dd
                                              className="mt-0.5 truncate text-sm text-gray-800"
                                              title={val !== '—' ? val : undefined}
                                            >
                                              {val === '—'
                                                ? <span className="text-xs italic text-gray-300">—</span>
                                                : val}
                                            </dd>
                                          </div>
                                        );
                                      })}
                                    </dl>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                }
              </tbody>
            </table>
          </div>

          {totalCount > 0 && (
            <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3">
              <p className="text-sm text-gray-500">
                Showing{' '}
                <span className="font-medium text-gray-800">{start.toLocaleString()}</span>
                {'–'}
                <span className="font-medium text-gray-800">{end.toLocaleString()}</span>
                {' of '}
                <span className="font-medium text-gray-800">{totalCount.toLocaleString()}</span>
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1 || loadingData}
                  className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >«</button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => p - 1)}
                  disabled={currentPage === 1 || loadingData}
                  className="rounded border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >Prev</button>
                <span className="px-2 text-sm text-gray-600">{currentPage} / {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => p + 1)}
                  disabled={currentPage >= totalPages || loadingData}
                  className="rounded border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >Next</button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage >= totalPages || loadingData}
                  className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >»</button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}