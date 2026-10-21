import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results', 'blob-report'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, jsxA11y.flatConfigs.strict],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Keine Variablen, die das Fenster und seine Objekte verdecken: wer darunter
      // `window.matchMedia` schreibt, bekäme sonst einen verwirrenden Typfehler oder Unsinn.
      // `location` aus `useLocation()` bleibt erlaubt (übliche Schreibweise im Router)
      'id-denylist': ['error', 'window', 'document'],
    },
  },
  {
    // Die App rechnet fest in Wiener Zeit (lib/zone.ts), nie in der Zone des Geräts: keine Getter,
    // Setter oder Konstruktoren in Ortszeit, Formate nur über zonedFormat (lib/time.ts)
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...[
          'getHours',
          'getMinutes',
          'getSeconds',
          'getDate',
          'getDay',
          'getMonth',
          'getFullYear',
          'getYear',
          'getTimezoneOffset',
          'setHours',
          'setMinutes',
          'setSeconds',
          'setDate',
          'setMonth',
          'setFullYear',
          'toLocaleDateString',
          'toLocaleTimeString',
          'toDateString',
          'toTimeString',
        ].map((property) => ({
          property,
          message: 'Ortszeit des Geräts: wallClock() aus lib/zone.ts nutzen (Wiener Zeit).',
        })),
        {
          // Am Datum ohne `timeZone` die Zone des Geräts; gilt auch für Zahlen, daher beide Wege
          property: 'toLocaleString',
          message:
            'Datum: Formate in Wiener Zeit nur über zonedFormat() aus lib/time.ts; Zahl: Intl.NumberFormat.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length>1]",
          message: 'Ortszeit des Geräts: viennaTime() aus lib/zone.ts nutzen (Wiener Zeit).',
        },
        {
          selector:
            "NewExpression[callee.name='Date'] > Literal[value=/^\\d{4}-\\d{2}-\\d{2}([T ][\\d:.]*)?$/]",
          message:
            'Ohne Zone heißt das UTC (nur Datum) oder Ortszeit des Geräts: parseIsoDate() bzw. viennaTime() aus lib/zone.ts nutzen.',
        },
        {
          // `new Date(`${datum}T${uhrzeit}`)` rechnete die Uhrzeit in der Zone des Geräts (Bug INT-58)
          selector: "NewExpression[callee.name='Date'] > TemplateLiteral",
          message:
            'Zusammengesetzter Text ohne Zone heißt Ortszeit des Geräts: atClockTime(), parseIsoDate() bzw. viennaTime() aus lib/zone.ts nutzen.',
        },
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='parse'] > :matches(TemplateLiteral, Literal[value=/^\\d{4}-\\d{2}-\\d{2}([T ][\\d:.]*)?$/])",
          message:
            'Ohne Zone heißt das UTC (nur Datum) oder Ortszeit des Geräts: parseIsoDate() bzw. viennaTime() aus lib/zone.ts nutzen.',
        },
        {
          // Mit und ohne `new`: Intl.DateTimeFormat(…) ohne `timeZone` formatiert in Ortszeit
          selector:
            ":matches(NewExpression, CallExpression)[callee.object.name='Intl'][callee.property.name='DateTimeFormat']",
          message: 'Formate in Wiener Zeit nur über zonedFormat() aus lib/time.ts.',
        },
      ],
    },
  },
  {
    // Hier wohnt die Umrechnung selbst
    files: ['src/lib/zone.ts', 'src/lib/time.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // Playwright-Tests und ihre Konfiguration laufen in Node, nicht im Browser
    files: ['e2e/**/*.ts', 'playwright.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Ersatz-Backend für Entwicklung und E2E ohne Docker: CommonJS in Node, ohne Pakete
    files: ['e2e/fake-api/**/*.cjs'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: globals.node },
  },
  prettier,
);
