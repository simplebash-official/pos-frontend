import { ROUTES } from '@/constants/routes';
import { toIsoDate, type DayRange } from '@/shared/lib/date';
import type { JobKind, JobSort, JobSortField, JobsView, JobStage } from '../types';
import { isJobKey, JOB_KIND_LIST } from './jobKinds';

const STAGES: readonly JobStage[] = [
  'open',
  'overdue',
  'received',
  'diagnosing',
  'in_repair',
  'ready',
  'delivered',
  'cancelled',
  'deleted',
];

/** Whether `value` is a stage the server filters by. */
export const isJobStage = (value: string): value is JobStage =>
  STAGES.some((stage) => stage === value);

const SORT_FIELDS: readonly JobSortField[] = ['ticket', 'customer', 'created', 'due'];

/** Whether the server can sort by the column named `key`. */
export const isJobSortField = (key: string): key is JobSortField =>
  SORT_FIELDS.some((field) => field === key);

/** Rows per page the screen offers. */
export const PAGE_SIZES: readonly number[] = [25, 50, 100];

/** The screen's own starting point: the jobs still being worked on, 25 to a page. */
const STARTING_VIEW: JobsView = {
  kind: null,
  stage: 'open',
  search: '',
  technicianKey: null,
  created: null,
  due: null,
  sort: null,
  page: 1,
  pageSize: PAGE_SIZES[0],
};

/** What the address asked the screen to do besides filtering. */
export interface JobsUrl {
  view: JobsView;
  /** A job to open in its panel (`?jobKey=`). */
  openKey: string | null;
  /** A kind to start a new job of (`?new=`). */
  create: JobKind | null;
  /** Parameters that carried a value the screen cannot read; the page drops them. */
  invalid: readonly string[];
}

const positiveInteger = (text: string): number | null => {
  if (!/^[1-9]\d*$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
};

const isDay = (text: string): boolean =>
  /^[1-9]\d{3}-\d{2}-\d{2}$/.test(text) && toIsoDate(new Date(`${text}T00:00:00`)) === text;

/** `2026-12-01..2026-12-31`: the first and the last day. */
const parseDays = (text: string): DayRange | null => {
  const [from, to, ...rest] = text.split('..');
  if (to === undefined || rest.length > 0 || !isDay(from) || !isDay(to) || from > to) return null;
  return { from, to };
};

/** `due-desc`: the column and the direction. */
const parseSort = (text: string): JobSort | null => {
  const [field, direction, ...rest] = text.split('-');
  if (rest.length > 0 || !isJobSortField(field)) return null;
  return direction === 'asc' || direction === 'desc' ? { field, direction } : null;
};

/**
 * Reads the Jobs screen's state from the address. This is the one place its starting values
 * live: an absent parameter means the starting value, and a value that cannot be read is
 * reported in `invalid` (never silently turned into another one). Someone who may not see the
 * deleted jobs (`mayDelete`) cannot read that stage either.
 */
export const parseJobsView = (params: URLSearchParams, mayDelete: boolean): JobsUrl => {
  const view: JobsView = { ...STARTING_VIEW };
  const invalid: string[] = [];
  let openKey: string | null = null;
  let create: JobKind | null = null;

  const kind = params.get('kind');
  if (kind !== null) {
    const found = JOB_KIND_LIST.find((candidate) => candidate === kind);
    if (found === undefined) invalid.push('kind');
    else view.kind = found;
  }

  const stage = params.get('stage');
  if (stage === 'all') {
    view.stage = null;
  } else if (stage !== null) {
    const found = STAGES.find((candidate) => candidate === stage);
    if (found === undefined || (found === 'deleted' && !mayDelete)) invalid.push('stage');
    else view.stage = found;
  }

  const search = params.get('q');
  if (search !== null) view.search = search;

  const technician = params.get('tech');
  if (technician !== null) {
    if (technician.trim() === '') invalid.push('tech');
    else view.technicianKey = technician;
  }

  for (const name of ['created', 'due'] as const) {
    const days = params.get(name);
    if (days === null) continue;
    const range = parseDays(days);
    if (range === null) invalid.push(name);
    else view[name] = range;
  }

  const sort = params.get('sort');
  if (sort !== null) {
    view.sort = parseSort(sort);
    if (view.sort === null) invalid.push('sort');
  }

  const page = params.get('page');
  if (page !== null) {
    const value = positiveInteger(page);
    if (value === null) invalid.push('page');
    else view.page = value;
  }

  const size = params.get('size');
  if (size !== null) {
    const value = positiveInteger(size);
    if (value === null || !PAGE_SIZES.includes(value)) invalid.push('size');
    else view.pageSize = value;
  }

  const jobKey = params.get('jobKey');
  if (jobKey !== null) {
    if (isJobKey(jobKey)) openKey = jobKey;
    else invalid.push('jobKey');
  }

  const wanted = params.get('new');
  if (wanted !== null) {
    const found = JOB_KIND_LIST.find((candidate) => candidate === wanted);
    if (found === undefined) invalid.push('new');
    else create = found;
  }

  return { view, openKey, create, invalid };
};

/** The address parameters for a view; a starting value is left out, so the address stays short. */
export const jobsViewParams = (view: JobsView): URLSearchParams => {
  const params = new URLSearchParams();
  if (view.kind !== null) params.set('kind', view.kind);
  if (view.stage === null) params.set('stage', 'all');
  else if (view.stage !== STARTING_VIEW.stage) params.set('stage', view.stage);
  if (view.search !== '') params.set('q', view.search);
  if (view.technicianKey !== null) params.set('tech', view.technicianKey);
  if (view.created !== null) params.set('created', `${view.created.from}..${view.created.to}`);
  if (view.due !== null) params.set('due', `${view.due.from}..${view.due.to}`);
  if (view.sort !== null) params.set('sort', `${view.sort.field}-${view.sort.direction}`);
  if (view.page !== STARTING_VIEW.page) params.set('page', String(view.page));
  if (view.pageSize !== STARTING_VIEW.pageSize) params.set('size', String(view.pageSize));
  return params;
};

/** A link to the Jobs screen showing `kind` jobs in `stage` (every kind when `kind` is omitted). */
export const jobsLink = (filter: { kind?: JobKind; stage?: JobStage | 'all' }): string => {
  const params = new URLSearchParams();
  if (filter.kind !== undefined) params.set('kind', filter.kind);
  if (filter.stage !== undefined && filter.stage !== 'open') params.set('stage', filter.stage);
  const query = params.toString();
  return query === '' ? ROUTES.JOBS : `${ROUTES.JOBS}?${query}`;
};

/** A link that opens one job in its panel. */
export const jobLink = (key: string): string => `${ROUTES.JOBS}?jobKey=${encodeURIComponent(key)}`;

/** A link that opens the form for a new job of `kind`. */
export const newJobLink = (kind: JobKind): string => `${ROUTES.JOBS}?new=${kind}`;

/** Whether `view` narrows the list beyond the stage tabs' starting choice. */
export const hasActiveFilters = (view: JobsView): boolean =>
  view.kind !== null ||
  view.stage !== STARTING_VIEW.stage ||
  view.search.trim() !== '' ||
  view.technicianKey !== null ||
  view.created !== null ||
  view.due !== null;

/** The deepest position the server's list reaches (`page * pageSize`). */
export const MAX_LIST_DEPTH = 1000;

/** How many pages the server lets this view reach, whatever the total says. */
export const reachablePages = (totalPages: number, pageSize: number): number =>
  Math.min(totalPages, Math.floor(MAX_LIST_DEPTH / pageSize));
