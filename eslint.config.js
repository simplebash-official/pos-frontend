import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier';

// The interface scales by changing the root font-size, so a size has to be in rem to follow it.
// A bare number in an inline style is pixels and would stay the same size on a small screen: write
// `rem(N)` (from '@mantine/core') instead. 1 to 2 px hairlines are left alone. See "Interface scale"
// in CLAUDE.md.
const SIZE_KEYS =
  '/^(width|height|minWidth|maxWidth|minHeight|maxHeight|fontSize|padding|paddingTop|paddingBottom|paddingLeft|paddingRight|paddingInline|paddingBlock|margin|marginTop|marginBottom|marginLeft|marginRight|marginInline|marginBlock|gap|rowGap|columnGap|top|left|right|bottom|inset|flexBasis)$/';
const STYLE_ATTRIBUTE = 'JSXAttribute[name.name=/[sS]tyle/]';
const UNSCALED_SIZE_MESSAGE =
  "A bare number in a style is pixels and does not follow the interface scale. Use rem(N) from '@mantine/core'.";

// A stored phone number is shown through `formatPhone`, so all of them are spaced alike. These are
// the ways a screen shows a value as it is: as text, as the text after `&&`, or as a list item's
// description.
const RAW_PHONE_MESSAGE =
  "Show a phone number with `formatPhone` (and copy it with `plainPhone`) from '@/shared/lib/phone'.";
const PHONE_VALUE =
  ':matches(MemberExpression[property.name=/phone$/i], Identifier[name=/phone$/i])';
const RAW_PHONE_SELECTORS = [
  `JSXElement > JSXExpressionContainer > ${PHONE_VALUE}`,
  `JSXElement > JSXExpressionContainer > LogicalExpression > ${PHONE_VALUE}.right`,
  `Property[key.name='description'] > ${PHONE_VALUE}.value`,
];

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'graphify-out/**',
      'graph.json',
      '.agents/**',
      '.claude/**',
      '.github/**',
      '.obsidian/**',
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended, eslintConfigPrettier],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: `${STYLE_ATTRIBUTE} Property[key.name=${SIZE_KEYS}] > Literal[value>2]`,
          message: UNSCALED_SIZE_MESSAGE,
        },
        {
          selector: `${STYLE_ATTRIBUTE} Property[key.name=${SIZE_KEYS}] > ConditionalExpression > Literal[value>2]`,
          message: UNSCALED_SIZE_MESSAGE,
        },
        {
          selector: `${STYLE_ATTRIBUTE} Property[key.name='borderRadius'] > Literal[value>2][value<100]`,
          message: UNSCALED_SIZE_MESSAGE,
        },
        ...RAW_PHONE_SELECTORS.map((selector) => ({ selector, message: RAW_PHONE_MESSAGE })),
      ],
      // Every toast goes through `notify` (`@/shared/notify`) so all of them look and read alike.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@mantine/notifications',
              message: "Use `notify` from '@/shared/notify' for toasts.",
            },
          ],
        },
      ],
    },
  },
  {
    // The toast engine itself, the provider that mounts the container, the activity log that
    // records each toast, and tests that mock Mantine.
    files: [
      'src/shared/notify/**',
      'src/app/providers.tsx',
      'src/shared/logging/capture/app.ts',
      '**/__tests__/**',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Tests build style objects freely, and the label designer canvas is drawn in real pixels on
    // purpose: millimetres times its own zoom, with pointer maths in the same pixels.
    files: ['**/__tests__/**', 'src/features/labels/components/LabelCanvas.tsx'],
    rules: { 'no-restricted-syntax': 'off' },
  }
);
