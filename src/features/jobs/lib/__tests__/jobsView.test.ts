import { describe, expect, it } from 'vitest';
import { RESOURCE_QUERY_ROOTS } from '@/features/sync-status/lib/resourceQueryKeys';
import { queryKeys } from '@/api/queryKeys';
import { jobKindOfKey, isJobKey } from '../jobKinds';
import {
  hasActiveFilters,
  jobLink,
  jobsLink,
  jobsViewParams,
  newJobLink,
  parseJobsView,
  reachablePages,
} from '../jobsView';

const parse = (query: string) => parseJobsView(new URLSearchParams(query), true);

describe('parseJobsView', () => {
  it('starts on the open jobs, 25 to a page', () => {
    const { view, invalid } = parse('');
    expect(view).toEqual({
      kind: null,
      stage: 'open',
      search: '',
      technicianKey: null,
      created: null,
      due: null,
      sort: null,
      page: 1,
      pageSize: 25,
    });
    expect(invalid).toEqual([]);
  });

  it('reads every parameter', () => {
    const { view, openKey, create } = parse(
      'kind=print&stage=ready&q=mug&tech=emp_1&created=2026-12-01..2026-12-31&due=2026-12-05..2026-12-05&sort=due-desc&page=3&size=50&jobKey=rep_7&new=repair'
    );
    expect(view).toEqual({
      kind: 'print',
      stage: 'ready',
      search: 'mug',
      technicianKey: 'emp_1',
      created: { from: '2026-12-01', to: '2026-12-31' },
      due: { from: '2026-12-05', to: '2026-12-05' },
      sort: { field: 'due', direction: 'desc' },
      page: 3,
      pageSize: 50,
    });
    expect(openKey).toBe('rep_7');
    expect(create).toBe('repair');
  });

  it('reads the deleted stage only for someone who may delete jobs', () => {
    expect(parse('stage=deleted').view.stage).toBe('deleted');
    const staff = parseJobsView(new URLSearchParams('stage=deleted'), false);
    expect(staff.view.stage).toBe('open');
    expect(staff.invalid).toEqual(['stage']);
  });

  it('reads stage=all as every stage', () => {
    expect(parse('stage=all').view.stage).toBeNull();
  });

  it('reports values it cannot read instead of mapping them', () => {
    const { view, invalid } = parse(
      'kind=x&stage=nope&page=0&size=7&created=today&due=2026-12-05&sort=due&tech=%20&jobKey=zzz&new=x'
    );
    expect(invalid).toEqual([
      'kind',
      'stage',
      'tech',
      'created',
      'due',
      'sort',
      'page',
      'size',
      'jobKey',
      'new',
    ]);
    expect(view.kind).toBeNull();
    expect(view.stage).toBe('open');
    expect(view.page).toBe(1);
  });

  it.each(['2026-12-31..2026-12-01', '2026-02-30..2026-03-01', '2026-12-01..', 'a..b..c', '..'])(
    'refuses %s as a run of days',
    (days) => {
      const { view, invalid } = parse(`created=${days}`);
      expect(invalid).toEqual(['created']);
      expect(view.created).toBeNull();
    }
  );

  it.each(['phone-asc', 'due-up', 'due-asc-x', '-'])('refuses %s as a sort', (sort) => {
    const { view, invalid } = parse(`sort=${sort}`);
    expect(invalid).toEqual(['sort']);
    expect(view.sort).toBeNull();
  });

  it('round-trips a view through its parameters', () => {
    const view = parse(
      'kind=repair&stage=all&q=a&created=2026-12-01..2026-12-31&due=2026-12-05..2026-12-05&sort=customer-asc&page=2&size=100'
    ).view;
    expect(parse(jobsViewParams(view).toString()).view).toEqual(view);
    expect(jobsViewParams(parse('').view).toString()).toBe('');
  });
});

describe('job keys and links', () => {
  it('tells the kind from the key and refuses an unknown one', () => {
    expect(jobKindOfKey('rep_1')).toBe('repair');
    expect(jobKindOfKey('prn_1')).toBe('print');
    expect(() => jobKindOfKey('inv_1')).toThrow();
    expect(isJobKey('inv_1')).toBe(false);
  });

  it('builds the links other screens use', () => {
    expect(jobsLink({})).toBe('/jobs');
    expect(jobsLink({ kind: 'repair', stage: 'ready' })).toBe('/jobs?kind=repair&stage=ready');
    expect(jobsLink({ kind: 'print', stage: 'all' })).toBe('/jobs?kind=print&stage=all');
    expect(jobLink('rep_1')).toBe('/jobs?jobKey=rep_1');
    expect(newJobLink('print')).toBe('/jobs?new=print');
  });

  it('knows when a filter is on and how deep the list reaches', () => {
    expect(hasActiveFilters(parse('').view)).toBe(false);
    expect(hasActiveFilters(parse('q=x').view)).toBe(true);
    expect(hasActiveFilters(parse('created=2026-12-01..2026-12-31').view)).toBe(true);
    expect(hasActiveFilters(parse('due=2026-12-01..2026-12-31').view)).toBe(true);
    expect(hasActiveFilters(parse('sort=due-asc').view)).toBe(false);
    expect(reachablePages(40, 25)).toBe(40);
    expect(reachablePages(500, 25)).toBe(40);
    expect(reachablePages(500, 100)).toBe(10);
  });
});

describe('keeping the list fresh', () => {
  it('refetches the jobs list when repairs or print jobs change', () => {
    expect(RESOURCE_QUERY_ROOTS.repairs).toContainEqual(queryKeys.jobs.all);
    expect(RESOURCE_QUERY_ROOTS.printJobs).toContainEqual(queryKeys.jobs.all);
  });
});
