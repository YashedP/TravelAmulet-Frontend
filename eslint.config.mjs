import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import queryPlugin from '@tanstack/eslint-plugin-query'
import { plugin as shadcn } from '@shadcn/lint'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...queryPlugin.configs['flat/recommended'],
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    '.playwright-mcp/**',
    '.claude/**',
    'design/**',
    'next-env.d.ts',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { shadcn },
    rules: {
      'shadcn/no-restyle': [
        'error',
        {
          allow: ['layout'],
          contracts: [
            { pattern: '^AlertDescription$', allow: ['layout', 'spacing'] },
            { pattern: '^FieldGroup$', allow: ['layout', 'spacing'] },
            { pattern: '^Alert$', allow: ['layout', 'spacing'] },
            {
              pattern: '^AlertTitle$',
              allow: ['layout', 'typography'],
              deny: ['font-*'],
            },
            { pattern: '^SheetContent$', allow: ['layout', 'spacing'] },
            {
              pattern: '^Field$',
              allow: ['layout', 'data-[invalid=true]:text-foreground'],
            },
            { pattern: '^Input$', allow: ['layout', 'pl-*', 'pr-*'] },
            { pattern: '^Table$', allow: ['layout', 'shape'] },
            {
              pattern: '^TableHeader$',
              allow: ['layout', 'bg-background'],
            },
            { pattern: '^TableHead$', allow: ['layout', 'spacing'] },
            { pattern: '^TableCell$', allow: ['layout', 'spacing'] },
            { pattern: '^Skeleton$', allow: ['layout', 'rounded'] },
          ],
        },
      ],
      'shadcn/no-raw-colors': ['error', { scanAllStrings: true }],
      'shadcn/no-arbitrary-values': ['error', { allow: ['layout'] }],
      'shadcn/no-inline-styles': 'error',
      'shadcn/no-unknown-classes': 'error',
      'shadcn/require-static-classes': 'error',
    },
  },
  {
    // sample data is prose, never classes: "via-ferrata" is not a gradient
    files: ['src/fixtures/**/*.ts'],
    rules: { 'shadcn/no-raw-colors': 'off' },
  },
  {
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: {
      'shadcn/no-restyle': 'off',
      'shadcn/no-arbitrary-values': 'off',
      'shadcn/require-static-classes': 'off',
    },
  },
])

export default eslintConfig
