import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { queryKeys } from '@/api/queryKeys';
import { creditNoteUsesCashDrawer } from '@/features/invoices/lib/invoiceStatus';
import {
  formatSessionClosingMessage,
  handleSessionClosingError,
  isSessionClosingError,
} from '../sessionClosing';

vi.mock('@mantine/notifications', () => ({
  notifications: { show: vi.fn() },
}));

describe('sessionClosing helpers', () => {
  beforeEach(() => {
    vi.mocked(notifications.show).mockReset();
  });

  it('detects SESSION_CLOSING API errors cleanly', () => {
    expect(isSessionClosingError({ statusCode: 409, code: 'SESSION_CLOSING' })).toBe(true);
    expect(isSessionClosingError({ statusCode: 409, code: 'VERSION_CONFLICT' })).toBe(false);
    expect(isSessionClosingError(new Error('boom'))).toBe(false);
    expect(isSessionClosingError(null)).toBe(false);
    expect(isSessionClosingError('SESSION_CLOSING')).toBe(false);
  });

  it('formats closing messages with or without a cashier name', () => {
    expect(formatSessionClosingMessage('Kasun Perera', 'Sales are paused.')).toBe(
      'Kasun Perera is counting the drawer. Sales are paused.'
    );
    expect(formatSessionClosingMessage('   ', 'Sales are paused.')).toBe('Sales are paused.');
    expect(formatSessionClosingMessage(null, 'Sales are paused.')).toBe('Sales are paused.');
  });

  it('invalidates sessions and shows orange notification on SESSION_CLOSING', () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();

    const msg = handleSessionClosingError(
      {
        statusCode: 409,
        code: 'SESSION_CLOSING',
        message: 'Cash count is in progress for this register session',
      },
      queryClient,
      { fallbackMessage: 'Fallback closing message' }
    );

    expect(msg).toBe('Cash count is in progress for this register session');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.billing.sessions.all });
    expect(notifications.show).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Cash Count In Progress',
        message: 'Cash count is in progress for this register session',
        color: 'warn',
      })
    );
  });

  it('uses fallback message on empty error text and respects notify: false', () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();

    const msg = handleSessionClosingError(
      { statusCode: 409, code: 'SESSION_CLOSING' },
      queryClient,
      { fallbackMessage: 'Fallback closing message', notify: false }
    );

    expect(msg).toBe('Fallback closing message');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.billing.sessions.all });
    expect(notifications.show).not.toHaveBeenCalled();
  });

  it('returns null without invalidating or notifying for other errors', () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();

    const msg = handleSessionClosingError(
      { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Bad amount' },
      queryClient,
      { fallbackMessage: 'Fallback closing message' }
    );

    expect(msg).toBeNull();
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(notifications.show).not.toHaveBeenCalled();
  });
});

describe('creditNoteUsesCashDrawer', () => {
  it('follows the method the cashier picked when the bill cannot say', () => {
    const picked = (chosenMethod: string) =>
      creditNoteUsesCashDrawer({ chosenMethod, refundLegs: [], refundBreakdown: {} });
    expect(picked('cash')).toBe(true);
    expect(picked('card')).toBe(false);
  });

  it('ignores even exchanges', () => {
    expect(
      creditNoteUsesCashDrawer({ chosenMethod: null, refundLegs: [], refundBreakdown: {} })
    ).toBe(false);
  });

  it('checks edited split breakdown legs accurately', () => {
    const base = {
      chosenMethod: null,
      refundLegs: [
        { method: 'cash', amountCents: 300 },
        { method: 'card', amountCents: 200 },
      ],
    };
    expect(creditNoteUsesCashDrawer({ ...base, refundBreakdown: {} })).toBe(true);
    expect(creditNoteUsesCashDrawer({ ...base, refundBreakdown: { cash: 0, card: 500 } })).toBe(
      false
    );
  });

  it('follows the one way the bill was paid', () => {
    const paidBy = (method: string) =>
      creditNoteUsesCashDrawer({
        chosenMethod: null,
        refundLegs: [{ method, amountCents: 500 }],
        refundBreakdown: {},
      });
    expect(paidBy('card')).toBe(false);
    expect(paidBy('cash')).toBe(true);
  });
});
