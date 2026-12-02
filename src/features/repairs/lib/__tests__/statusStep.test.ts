import { describe, expect, it } from 'vitest';
import { JOB_STATUS } from '@/constants';
import type { RepairItem, RepairJob } from '../../types';
import { repairStepBlock } from '../statusStep';

const item = (): RepairItem => ({ key: 'rit_1', description: 'Screen' }) as RepairItem;

const job = (items: RepairItem[], kind: RepairJob['kind'] = { kind: 'standard' }) => ({
  kind,
  items,
});

const ASKS_FOR_WORK = 'Add the work and its price first. Press Edit.';

describe('repairStepBlock', () => {
  it('lets a job with no work be diagnosed and repaired', () => {
    expect(repairStepBlock(job([]), JOB_STATUS.DIAGNOSING)).toBeNull();
    expect(repairStepBlock(job([]), JOB_STATUS.IN_REPAIR)).toBeNull();
  });

  it('asks for the work before ready or handed back', () => {
    expect(repairStepBlock(job([]), JOB_STATUS.READY)).toBe(ASKS_FOR_WORK);
    expect(repairStepBlock(job([]), JOB_STATUS.DELIVERED)).toBe(ASKS_FOR_WORK);
  });

  it('lets a job with work take any step', () => {
    expect(repairStepBlock(job([item()]), JOB_STATUS.READY)).toBeNull();
    expect(repairStepBlock(job([item()]), JOB_STATUS.DELIVERED)).toBeNull();
  });

  it('never blocks a warranty rework', () => {
    const rework: RepairJob['kind'] = {
      kind: 'warranty_rework',
      claimKey: 'c',
      claimNumber: 'WCL-1',
      originalRepairKey: 'r',
      originalTicketNumber: 'REP-1',
    };
    expect(repairStepBlock(job([], rework), JOB_STATUS.READY)).toBeNull();
    expect(repairStepBlock(job([], rework), JOB_STATUS.DELIVERED)).toBeNull();
  });
});
