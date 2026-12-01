import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { inventoryImportConfig } from '@/features/inventory/config/inventoryImportConfig';
import { parseSpreadsheetFile } from '../fileParser';
import { generateTemplateBlob } from '../templateGenerator';
import type { ImportConfig } from '../../types';

describe('templateGenerator - generateTemplateBlob', () => {
  const mockConfig: ImportConfig = {
    target: 'inventory',
    title: 'Test Template',
    description: 'A test template',
    templateFileName: 'sample_items',
    columns: [
      { key: 'name', label: 'Item Name', required: true, example: 'Example Product' },
      { key: 'price', label: 'Price', required: true, example: 99.99 },
    ],
    sampleRows: [
      { name: 'Demo Item 1', price: 10.5 },
      { name: 'Demo Item 2', price: 20.0 },
    ],
  };

  it.each(['xlsx', 'csv'] as const)(
    'imports the downloaded inventory %s template with every sample row valid',
    async (format) => {
      const blob = generateTemplateBlob(inventoryImportConfig, format);
      const file = new File([blob], `template.${format}`, { type: blob.type });

      const result = await parseSpreadsheetFile(file, inventoryImportConfig);

      expect(result.rows.map((row) => row._errors)).toEqual([{}, {}, {}]);
      expect(result.rows[0].data).toMatchObject({
        name: 'USB-C Fast Charger 30W',
        sellingPrice: 1500,
        stockQuantity: 25,
      });
    }
  );

  it('generates a valid CSV blob with headers and sample rows', async () => {
    const blob = generateTemplateBlob(mockConfig, 'csv');
    expect(blob.type).toContain('text/csv');

    const text = await blob.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    expect(lines[0]).toBe('Item Name,Price');
    expect(lines[1]).toBe('Demo Item 1,10.5');
    expect(lines[2]).toBe('Demo Item 2,20');
  });

  // Excel reads a CSV as the local single-byte code page unless it starts with a UTF-8 BOM.
  it('writes the CSV as UTF-8 with a BOM and reads non-English text back', async () => {
    const name = 'Café කේබල් தமிழ்';
    const config = { ...mockConfig, sampleRows: [{ name, price: 1 }] };

    const blob = generateTemplateBlob(config, 'csv');

    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).toContain(name);

    const result = await parseSpreadsheetFile(new File([blob], 'template.csv'), config);
    expect(result.rows[0].data.name).toBe(name);
  });

  it('generates a valid XLSX blob readable by SheetJS', async () => {
    const blob = generateTemplateBlob(mockConfig, 'xlsx');
    expect(blob.type).toContain('application/vnd.openxmlformats');

    const buffer = await blob.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    expect(wb.SheetNames).toContain('Import Template');

    const ws = wb.Sheets['Import Template'];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
    expect(rows[0]).toEqual(['Item Name', 'Price']);
    expect(rows[1]).toEqual(['Demo Item 1', 10.5]);
  });
});
