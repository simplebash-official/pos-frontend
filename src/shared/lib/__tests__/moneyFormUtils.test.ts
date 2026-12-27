import { describe, it, expect } from 'vitest';
import {
  fromRepairJob,
  toRepairInput,
  fromPrintJob,
  toPrintJobInput,
  fromEmployee,
  toEmployeeInput,
} from '../moneyFormUtils';
import type { RepairJob } from '@/features/repairs/types';
import type { PrintJob } from '@/features/print-jobs/types';
import type { Employee } from '@/features/employees/types';

describe('moneyFormUtils conversions', () => {
  describe('Repair Job Conversions', () => {
    it('generates default empty form values when job is null/undefined', () => {
      const defaults = fromRepairJob(null);
      expect(defaults.customerKey).toBe('');
      expect(defaults.customerName).toBe('');
      expect(defaults.status).toBe('received');
      expect(defaults.splitType).toBe('percentage');
      expect(defaults.splitValueRupeesOrPercent).toBe(30);
    });

    it('populates form from existing repair job converting cents to rupees', () => {
      const job: RepairJob = {
        id: 'rep_1',
        ticketNumber: 'REP-001',
        customerKey: 'cus_test',
        customerName: 'Alice',
        customerPhone: '0771234567',
        deviceModel: 'iPhone 13',
        issueDescription: 'Cracked screen',
        serialNumber: 'IMEI-1',
        status: 'in_repair',
        kind: { kind: 'standard' },
        items: [],
        priceCents: 0,
        costCents: 0,
        assignedEmployeeId: 'emp_1',
        assignedEmployeeName: 'Bob',
        splitType: 'fixed',
        splitValue: 2000, // Rs. 20.00 in fixed cents
        version: 1,
        createdAt: '2026-08-20T10:00:00.000Z',
      };

      const form = fromRepairJob(job);
      expect(form.customerKey).toBe('cus_test');
      expect(form.customerName).toBe('Alice');
      expect(form.serialNumber).toBe('IMEI-1');
      expect(form.splitValueRupeesOrPercent).toBe(20);
    });

    it('converts form values to repair input converting rupees to cents', () => {
      const values = {
        customerKey: 'cus_test',
        customerName: 'Alice',
        customerPhone: '0771234567',
        deviceModel: 'iPhone 13',
        serialNumber: '  ',
        issueDescription: 'Cracked screen',
        promisedReadyAt: '2026-09-15',
        status: 'in_repair' as const,
        assignedEmployeeId: 'emp_1',
        assignedEmployeeName: 'Bob',
        splitType: 'fixed' as const,
        splitValueRupeesOrPercent: 20,
      };
      const items = [
        {
          description: 'Replace screen',
          laborCents: 250000,
          warranty: { coverage: { kind: 'none' as const } },
        },
      ];
      const input = toRepairInput(values, items, undefined);

      expect(input.customer).toEqual({ customerKey: 'cus_test' });
      expect(input.serialNumber).toBeUndefined();
      expect(input.items).toEqual(items);
      // A handed-back job sends no items, so the saved ones stay as they are.
      expect(toRepairInput(values, undefined, undefined).items).toBeUndefined();
      expect(input.assignment?.splitValue).toBe(2000); // 20 rupees -> 2000 cents
      expect(input.promisedReadyAt).toBe('2026-09-15');
    });
  });

  describe('Print Job Conversions', () => {
    it('starts a new print job with no type chosen', () => {
      const defaults = fromPrintJob(null);
      expect(defaults.customerKey).toBe('');
      expect(defaults.customerName).toBe('');
      expect(defaults.customerPhone).toBe('');
      expect(defaults.jobType).toBeNull();
      expect(defaults.quantity).toBe(1);
      expect(defaults.splitType).toBe('fixed');
      expect(defaults.splitValueRupeesOrPercent).toBe(500);
    });

    it('populates form from existing print job with customerPhone', () => {
      const job: PrintJob = {
        id: 'prn_1',
        ticketNumber: 'PRN-001',
        customerKey: 'cus_test',
        customerName: 'Bob',
        customerPhone: '0711122334',
        jobType: 'mug',
        quantity: 2,
        status: 'received',
        note: 'Logo on both sides',
        kind: { kind: 'standard' },
        items: [],
        frames: [],
        priceCents: 0,
        costCents: 0,
        version: 1,
        createdAt: '2026-08-20T10:00:00.000Z',
      };

      const form = fromPrintJob(job);
      expect(form.customerKey).toBe('cus_test');
      expect(form.customerName).toBe('Bob');
      expect(form.customerPhone).toBe('0711122334');
      expect(form.jobType).toBe('mug');
      expect(form.note).toBe('Logo on both sides');
    });

    it('converts form values to print job input with cents conversion', () => {
      const values = {
        customerKey: 'cus_test',
        customerName: 'Charlie',
        customerPhone: '0712345678',
        jobType: 't-shirt' as const,
        quantity: 5,
        promisedReadyAt: null,
        status: 'ready' as const,
        note: '  Two boxes  ',
        assignedEmployeeId: 'emp_2',
        assignedEmployeeName: 'David',
        splitType: 'percentage' as const,
        splitValueRupeesOrPercent: 15,
      };
      const items = [
        {
          description: 'Mug printing',
          quantity: 5,
          source: { type: 'service' as const, unitPriceCents: 20_000 },
          warranty: { coverage: { kind: 'none' as const } },
        },
      ];
      const input = toPrintJobInput(values, {
        items,
        frames: undefined,
        note: true,
        oneLine: undefined,
      });

      expect(input.customer).toEqual({ customerKey: 'cus_test' });
      expect(input.jobType).toBe('t-shirt');
      expect(input.quantity).toBe(5);
      expect(input.items).toEqual(items);
      expect(input.note).toBe('Two boxes');
      expect(input.assignment?.splitValue).toBe(15);

      // Untouched items and note are not sent, so the saved ones stay as they are.
      const unchanged = toPrintJobInput(values, {
        items: undefined,
        frames: undefined,
        note: false,
        oneLine: undefined,
      });
      expect(() =>
        toPrintJobInput(
          { ...values, jobType: null },
          { items, frames: undefined, note: true, oneLine: undefined }
        )
      ).toThrow('without its type');
      expect(unchanged.items).toBeUndefined();
      expect(unchanged.note).toBeUndefined();
      // A typed note that was wiped is sent empty, which removes it.
      expect(
        toPrintJobInput(
          { ...values, note: '   ' },
          { items, frames: undefined, note: true, oneLine: undefined }
        ).note
      ).toBe('');
    });
  });

  describe('Employee Conversions', () => {
    it('converts employee entity to form values', () => {
      const emp: Employee = {
        id: 'emp_1',
        key: 'emp_1',
        name: 'Eve',
        phone: '0751234567',
        role: 'technician',
        defaultSplitType: 'fixed',
        defaultSplitValue: 3500, // Rs. 35.00
        status: 'active',
        createdAt: '2026-08-20T10:00:00.000Z',
        updatedAt: '2026-08-20T10:00:00.000Z',
      };

      const form = fromEmployee(emp);
      expect(form.name).toBe('Eve');
      expect(form.defaultSplitValueRupeesOrPercent).toBe(35);
    });

    it('converts employee form values to input payload', () => {
      const input = toEmployeeInput({
        name: 'Eve',
        phone: '0751234567',
        role: 'technician',
        defaultSplitType: 'percentage',
        defaultSplitValueRupeesOrPercent: 25,
        status: 'active',
      });

      expect(input.name).toBe('Eve');
      expect(input.defaultSplitValue).toBe(25);
    });
  });
});
