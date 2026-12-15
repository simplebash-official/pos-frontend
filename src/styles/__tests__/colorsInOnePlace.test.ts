import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every colour in the app is defined in `src/styles/colors/`. Everywhere else names a meaning
 * (`color="error"`), a role (`JOB_STATUS_COLOR[status]`) or a token (`var(--bg-card)`), so a colour
 * can be changed in one place and cannot be right in one theme and wrong in the other. There is no
 * list of excused files on purpose.
 */
const ROOT = path.resolve(__dirname, '../../..');
const SRC = path.join(ROOT, 'src');

const HUES =
  'red|pink|grape|violet|indigo|blue|cyan|teal|green|lime|yellow|orange|gray|amber|bordeaux';
const MEANINGS = 'brand|ok|busy|warn|error|idle';

const RULES: { name: string; pattern: RegExp }[] = [
  {
    name: 'hex colour',
    pattern: /(?<![\w&/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/,
  },
  { name: 'rgb() or hsl()', pattern: /\b(?:rgba?|hsla?)\(/ },
  { name: 'light-dark()', pattern: /light-dark\(/ },
  {
    name: 'hue variable',
    pattern: new RegExp(`--mantine-color-(?:(?:${HUES}|dark|white|black)\\b|\\$\\{)`),
  },
  { name: 'hue name', pattern: new RegExp(`(['"\`])(?:${HUES}|white|black)(?:\\.\\d)?\\1`) },
  {
    name: 'fixed shade',
    pattern: new RegExp(
      `(['"\`])(?:dark|${MEANINGS})\\.\\d\\1|\\}\\.\\d['"\`]|--mantine-color-(?:${MEANINGS})-\\d`
    ),
  },
  {
    name: 'colour keyword',
    pattern:
      /(?:color|background|border[\w-]*|fill|stroke|shadow|outline)\s*:\s*[^;,{}]*(?<![\w.-])(?:white|black|red|green|blue|orange|gray|grey)(?![\w-])/i,
  },
];

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    const relative = path.relative(SRC, full);
    if (entry.isDirectory()) {
      const skipped = entry.name === '__tests__' || relative === 'wasm';
      return skipped || relative === path.join('styles', 'colors') ? [] : sources(full);
    }
    return /\.(tsx?|css)$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : [];
  });

/** Comments may talk about colours; only code is checked. Line numbers are kept. */
const withoutComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''))
    .replace(/(^|\s)\/\/.*$/gm, '$1')
    // A sentence shown to the user is words, even when it quotes an example like #1A2B3C.
    .replace(/\bt\('[^'\n]*\s[^'\n]*'\)/g, "t('')");

const files = [...sources(SRC), path.join(ROOT, 'vite.config.ts')].map((file) => ({
  name: path.relative(ROOT, file),
  code: withoutComments(readFileSync(file, 'utf8')),
}));

describe('colours are defined in one place', () => {
  it('writes no colour outside src/styles/colors', () => {
    const offenders: string[] = [];
    for (const { name, code } of files) {
      code.split('\n').forEach((line, index) => {
        const bare = line.replace(/var\(--[\w-]+/g, 'var(');
        for (const rule of RULES) {
          const text = rule.name === 'colour keyword' ? bare : line;
          if (rule.pattern.test(text)) {
            offenders.push(`${name}:${index + 1} [${rule.name}] ${line.trim()}`);
          }
        }
      });
    }
    expect(offenders, `\n${offenders.join('\n')}\n`).toEqual([]);
  });

  it('uses no CSS variable that nothing declares (a typo would only show in one theme)', () => {
    const everything = sources(SRC)
      .concat(
        readdirSync(path.join(SRC, 'styles', 'colors'))
          .filter((name) => name.endsWith('.ts'))
          .map((name) => path.join(SRC, 'styles', 'colors', name))
      )
      .map((file) => withoutComments(readFileSync(file, 'utf8')))
      .join('\n');
    const declared = new Set(
      [
        // `--x:` in CSS and style objects, `['--x' as string]:`, and a name kept in a constant.
        ...everything.matchAll(/(--[a-zA-Z][\w-]*)(?:['"`] as string)?['"`\]]?\s*[:,]/g),
        ...everything.matchAll(/= '(--[a-zA-Z][\w-]*)'/g),
      ].map((match) => match[1])
    );
    const unknown = new Set<string>();
    for (const { name, code } of files) {
      for (const match of code.matchAll(/var\(\s*(--[\w-]+)(\$\{)?/g)) {
        const [, variable, templated] = match;
        if (templated !== undefined || /^--(mantine|app-shell)-/.test(variable)) continue;
        if (!declared.has(variable)) unknown.add(`${name}: ${variable}`);
      }
    }
    expect([...unknown]).toEqual([]);
  });

  // These are read before any script runs, so they cannot import the palette.
  it.each(['index.html', 'public/splashscreen.html', 'public/webview-diagnostics.js'])(
    '%s only uses colours the palette holds',
    (file) => {
      const palette = readFileSync(
        path.join(SRC, 'styles/colors/palette.ts'),
        'utf8'
      ).toLowerCase();
      const colours = readFileSync(path.join(ROOT, file), 'utf8').match(
        /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\([^)]*\)/g
      );
      expect((colours ?? []).filter((colour) => !palette.includes(colour.toLowerCase()))).toEqual(
        []
      );
    }
  );
});
