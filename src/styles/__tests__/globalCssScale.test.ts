import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The interface scales by changing the root font-size (`src/shared/ui-scale`), so a size written in
 * px in `global.css` would stay the same on a small screen. Sizes are written `rem(Npx)`; this keeps
 * the stylesheet that way. 1 to 2 px hairlines, shadows, transforms, filters, masks, outlines and
 * media-query widths (real viewport pixels on purpose) are not sizes of this kind.
 */
const SIZE_PROPERTY =
  /^(width|height|min-width|max-width|min-height|max-height|font-size|gap|row-gap|column-gap|top|right|bottom|left|inset|flex-basis|grid-template-columns|grid-template-rows|padding(-[a-z]+)?|margin(-[a-z]+)?|border-radius|background-size|contain-intrinsic-size|--drawer-size)$/;

const css = readFileSync(path.resolve(__dirname, '../global.css'), 'utf8');

/** Removes /* comments *\/ and the print block, where the page is deliberately fixed at 16px. */
const withoutIgnored = (source: string): string => {
  const noComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const printStart = noComments.indexOf('@media print');
  if (printStart === -1) return noComments;
  let depth = 0;
  let end = printStart;
  for (let i = noComments.indexOf('{', printStart); i < noComments.length; i++) {
    if (noComments[i] === '{') depth++;
    if (noComments[i] === '}' && --depth === 0) {
      end = i + 1;
      break;
    }
  }
  return noComments.slice(0, printStart) + noComments.slice(end);
};

const body = withoutIgnored(css);

describe('global.css interface scale', () => {
  it('writes every size above 2px as rem(), never as bare px', () => {
    const offenders: string[] = [];
    for (const line of body.split('\n')) {
      const declaration = /^\s*([a-z-]+)\s*:\s*(.+?);?\s*$/.exec(line);
      if (!declaration || !SIZE_PROPERTY.test(declaration[1])) continue;
      // The one place px is the unit on purpose: the root font-size that the scale multiplies.
      if (declaration[2].includes('var(--ui-scale)')) continue;
      const bare = declaration[2].replace(/rem\([^)]*\)/g, '');
      // Pills and circles use a radius far beyond any box, so scaling it changes nothing.
      if (declaration[1] === 'border-radius' && /\b(999|1000)px/.test(bare)) continue;
      if (/(?<![\w.-])(?:[3-9]|\d{2,})(?:\.\d+)?px/.test(bare) || /\b[3-9]\.\d+px/.test(bare)) {
        offenders.push(line.trim());
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps every rem() call on one line, which the Mantine PostCSS preset needs to convert it', () => {
    expect(body.match(/rem\(\s*\n/g)).toBeNull();
  });

  it('writes container query widths as rem(), so they follow the scaled root font-size', () => {
    const offenders = body
      .split('\n')
      .filter((line) => /@container[^{]*\d+(\.\d+)?px/.test(line.replace(/rem\([^)]*\)/g, '')))
      .map((line) => line.trim());
    expect(offenders).toEqual([]);
  });

  it('scales the root font-size and the icons from --ui-scale', () => {
    expect(body).toMatch(/html\s*{[^}]*font-size:\s*calc\(16px \* var\(--ui-scale\)\)/);
    expect(body).toMatch(/svg\.tabler-icon\s*{[^}]*zoom:\s*var\(--ui-scale\)/);
  });
});
