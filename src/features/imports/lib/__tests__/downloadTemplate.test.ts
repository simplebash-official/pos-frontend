// @vitest-environment jsdom
// Separate from templateGenerator.test.ts: jsdom's Blob cannot be read back.
import { describe, it, expect, vi } from 'vitest';
import { downloadTemplate } from '../templateGenerator';
import type { ImportConfig } from '../../types';

const config: ImportConfig = {
  target: 'inventory',
  title: 'Test Template',
  description: 'A test template',
  templateFileName: 'sample_items',
  columns: [{ key: 'name', label: 'Item Name', required: true }],
  sampleRows: [{ name: 'Demo Item' }],
};

describe('templateGenerator - downloadTemplate', () => {
  it.each(['xlsx', 'csv'] as const)('downloads the %s template under its file name', (format) => {
    // jsdom has neither; each test file gets its own environment, so assigning is enough.
    URL.createObjectURL = () => 'blob:template';
    URL.revokeObjectURL = vi.fn();
    const downloads: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloads.push(`${this.download} ${this.href}`);
    });

    downloadTemplate(config, format);

    expect(downloads).toEqual([`sample_items.${format} blob:template`]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:template');
    expect(document.querySelector('a')).toBeNull();
    click.mockRestore();
  });
});
