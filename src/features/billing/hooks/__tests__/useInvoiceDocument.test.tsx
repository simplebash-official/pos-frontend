/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { getInvoiceDocument } from '../../api/documentsApi';
import { useInvoiceDocument } from '../useInvoiceDocument';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../api/documentsApi', () => ({
  getInvoiceDocument: vi.fn(),
  getInvoiceDocumentDesign: vi.fn(),
}));

type InvoiceDocument = ReturnType<typeof useInvoiceDocument>;

const Probe = ({ report }: { report: (document: InvoiceDocument) => void }) => {
  const document = useInvoiceDocument('inv_1', 'a4-invoice', 'current');
  useEffect(() => report(document));
  return null;
};

describe('useInvoiceDocument', () => {
  let root: Root;
  let client: QueryClient;
  let latest: InvoiceDocument;
  const report = (document: InvoiceDocument) => {
    latest = document;
  };
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const show = async (isOpen: boolean) => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          {isOpen ? <Probe report={report} /> : null}
        </QueryClientProvider>
      );
    });
    await settle();
  };
  const before = new Blob(['before']);
  const after = new Blob(['after']);

  beforeEach(() => {
    vi.mocked(getInvoiceDocument).mockReset();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(document.createElement('div'));
  });
  afterEach(() => act(() => root.unmount()));

  it('fetches the PDF again each time it is opened', async () => {
    vi.mocked(getInvoiceDocument).mockResolvedValueOnce(before).mockResolvedValueOnce(after);
    await show(true);
    expect(latest.blob).toBe(before);
    await show(false);
    await show(true);
    expect(latest.blob).toBe(after);
  });

  it('gives out nothing to print while a newer PDF is on its way', async () => {
    let arrive: (blob: Blob) => void = () => undefined;
    vi.mocked(getInvoiceDocument)
      .mockResolvedValueOnce(before)
      .mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
    await show(true);
    await act(async () => {
      void client.invalidateQueries({ queryKey: queryKeys.billing.all });
    });
    await settle();
    expect(latest).toMatchObject({ blob: null, loading: true });
    await act(async () => arrive(after));
    await settle();
    expect(latest).toMatchObject({ blob: after, loading: false });
  });

  it('gives out nothing when the newer PDF cannot be fetched', async () => {
    vi.mocked(getInvoiceDocument)
      .mockResolvedValueOnce(before)
      .mockRejectedValueOnce(new Error('down'));
    await show(true);
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.billing.all });
    });
    await settle();
    expect(latest).toMatchObject({ blob: null, loading: false, error: true });
  });
});
