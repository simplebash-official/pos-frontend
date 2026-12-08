/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { usePrintJobEditor } from '@/features/print-jobs/hooks/usePrintJobEditor';
import type { PrintJob } from '@/features/print-jobs/types';
import { useRepairEditor } from '@/features/repairs/hooks/useRepairEditor';
import type { RepairJob } from '@/features/repairs/types';
import type { Employee } from '../../types';

let EMPLOYEES: Employee[] = [];
vi.mock('../useEmployees', () => ({ useAllEmployees: () => ({ data: EMPLOYEES }) }));
vi.mock('@/shared/hooks/useJobEarnings', () => ({
  toSplit: () => ({ splitType: null, splitValue: 0 }),
  useJobEarnings: () => ({ data: undefined }),
}));

// The harness signs in as username "t".
const owner = (overrides: Partial<Employee> = {}): Employee =>
  ({
    key: 'emp_owner',
    name: 'Mayura',
    role: 'owner',
    status: 'active',
    defaultSplitType: 'percentage',
    defaultSplitValue: 0,
    login: { userId: 'u1', username: 't', role: 'admin', isActive: true },
    ...overrides,
  }) as Employee;

const savedJob = (assignedEmployeeId: string | undefined) => ({
  id: 'job_1',
  status: 'received',
  kind: { kind: 'standard' },
  items: [],
  frames: [],
  deviceModel: 'A55',
  issueDescription: 'x',
  assignedEmployeeId,
});

const EDITORS = [
  {
    name: 'repair',
    useEditor: (job: unknown, active: boolean) =>
      useRepairEditor({
        job: job as RepairJob | null,
        active,
        onSubmit: async () => undefined,
        onSaved: () => undefined,
      }),
    typedField: 'deviceModel',
  },
  {
    name: 'print job',
    useEditor: (job: unknown, active: boolean) =>
      usePrintJobEditor({
        job: job as PrintJob | null,
        active,
        onSubmit: async () => undefined,
        onSaved: () => undefined,
      }),
    typedField: 'note',
  },
];

describe.each(EDITORS)('the owner on a new $name', ({ useEditor, typedField }) => {
  let root: Root;
  let editor: ReturnType<typeof useEditor>;

  const Probe = ({ job, active }: { job: unknown; active: boolean }) => {
    editor = useEditor(job, active);
    return null;
  };
  const render = async ({ role = 'admin', job = null as unknown, active = true } = {}) => {
    await act(async () => {
      root.render(
        <StrictMode>
          <TestHarness role={role}>
            <Probe job={job} active={active} />
          </TestHarness>
        </StrictMode>
      );
    });
  };
  const values = () => editor.form.values as unknown as Record<string, unknown>;
  // The two editors' form types differ; the test only needs to set a field.
  const type = (changes: Record<string, unknown>) =>
    act(async () => (editor.form.setValues as (v: Record<string, unknown>) => void)(changes));

  beforeEach(() => {
    root = createRoot(document.createElement('div'));
    EMPLOYEES = [owner()];
  });
  afterEach(() => act(() => root.unmount()));

  it('is chosen with no split, and is not an unsaved change', async () => {
    await render();
    expect(values().assignedEmployeeId).toBe('emp_owner');
    expect(values().splitType).toBeUndefined();
    expect(editor.dirty).toBe(false);
  });

  it('is chosen again each time a new job is opened', async () => {
    await render({ active: false });
    await render();
    await render({ active: false });
    await render();
    expect(values().assignedEmployeeId).toBe('emp_owner');
    expect(editor.dirty).toBe(false);
  });

  it.each([
    ['another login', 'manager', [owner()]],
    ['an owner with no profile', 'admin', []],
    ['an inactive profile', 'admin', [owner({ status: 'inactive' })]],
  ])('is not chosen for %s', async (_case, role, employees) => {
    EMPLOYEES = employees;
    await render({ role });
    expect(values().assignedEmployeeId).toBeUndefined();
  });

  it('is chosen when the staff list arrives late, keeping what was typed', async () => {
    EMPLOYEES = [];
    await render();
    await type({ [typedField]: 'typed' });
    EMPLOYEES = [owner()];
    await render();
    expect(values().assignedEmployeeId).toBe('emp_owner');
    expect(values()[typedField]).toBe('typed');
    expect(editor.dirty).toBe(true);
  });

  it('does not replace someone already picked', async () => {
    EMPLOYEES = [];
    await render();
    await type({ assignedEmployeeId: 'emp_1' });
    EMPLOYEES = [owner()];
    await render();
    expect(values().assignedEmployeeId).toBe('emp_1');
  });

  it.each(['emp_1', undefined])('leaves a saved job assigned to %s alone', async (assigned) => {
    await render({ job: savedJob(assigned) });
    expect(values().assignedEmployeeId).toBe(assigned);
  });
});
