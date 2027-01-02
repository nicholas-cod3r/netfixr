import stylistic from '@stylistic/eslint-plugin'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

const forbidImports = (message, ...group) => ({
  'no-restricted-imports': ['error', { patterns: [{ group, message }] }],
})

/** For the code of the client, but not for its tests. */
const forbidInClient = (...patterns) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: ['@netfixr/server', '**/apps/server/**'],
          message: 'The client must not depend on the server.',
        },
        {
          group: ['@netfixr/engine'],
          importNamePattern:
            '^(apply|createInitialState|createLocalSession|replay|isMet|isSolved|observe|find.*|GameState|Scenario)$',
          message: 'The UI may only use GameSession and visible state.',
        },
        ...patterns,
      ],
    },
  ],
})

const clientTests = ['**/*.test.{ts,tsx}', '**/test-support/**']

/** Statements that need air around them when they take more than one line. */
const blocks = [
  'block-like',
  'class',
  'function',
  'interface',
  'multiline-const',
  'multiline-export',
  'multiline-expression',
  'multiline-type',
]

export default defineConfig(
  { ignores: ['**/dist/**', '**/coverage/**', 'playwright-report/**', 'test-results/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true, allowNullish: true },
      ],
      '@typescript-eslint/no-confusing-void-expression': 'off',
      // Interfaces are async by design, even where one implementation has nothing to wait for.
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    // Prettier lays out the code, but leaves braces and blank lines to the author.
    files: ['**/*.{js,ts,tsx}'],
    plugins: { '@stylistic': stylistic },
    rules: {
      curly: ['error', 'all'],
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: blocks },
        { blankLine: 'always', prev: blocks, next: '*' },
      ],
      '@stylistic/lines-between-class-members': [
        'error',
        'always',
        { exceptAfterSingleLine: true },
      ],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    rules: forbidImports(
      'The client must not depend on the server.',
      '@netfixr/server',
      '**/apps/server/**',
    ),
  },
  {
    // The UI works with visible state only. Sessions are opened in one place, see ADR 0001.
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/sessions/**', ...clientTests],
    rules: forbidInClient(),
  },
  {
    files: ['apps/web/src/desktop/windows/**'],
    ignores: clientTests,
    rules: forbidInClient({
      group: ['**/linux/**'],
      message: 'Windows must not depend on Linux. Move what they share one folder up.',
    }),
  },
  {
    files: ['apps/web/src/desktop/linux/**'],
    ignores: clientTests,
    rules: forbidInClient({
      group: ['**/windows/**'],
      message: 'Linux must not depend on Windows. Move what they share one folder up.',
    }),
  },
  {
    files: ['apps/web/src/desktop/*', 'apps/web/src/terminal/**'],
    ignores: ['apps/web/src/desktop/systems.ts', ...clientTests],
    rules: forbidInClient({
      group: ['**/windows/**', '**/linux/**'],
      message: 'What the systems share must not depend on any of them. Only systems.ts knows them.',
    }),
  },
  {
    files: ['packages/content/src/**/*.ts', 'packages/shared/src/**/*.ts'],
    rules: forbidImports(
      'Packages must not depend on apps.',
      '@netfixr/web',
      '@netfixr/server',
      '**/apps/**',
    ),
  },
  {
    // The engine must give the same result everywhere and every time.
    files: ['packages/engine/src/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^[^.]', message: 'The engine has no dependencies.' }] },
      ],
      'no-restricted-globals': [
        'error',
        'Date',
        'crypto',
        'performance',
        'setTimeout',
        'setInterval',
        'fetch',
        'process',
      ],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
    },
  },
)
