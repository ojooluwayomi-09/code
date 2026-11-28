/**
 * Boundary rules (docs/PROJECT_STRUCTURE.md §7). `pnpm check:boundaries` fails CI on any violation.
 * Each rule's `comment` explains how to fix it.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'api-module-internals-are-private',
      comment: 'Import another API module only through its index.ts (public API), e.g. "../identity" — never its files.',
      severity: 'error',
      from: { path: '^apps/api/src/modules/([^/]+)/' },
      to: { path: '^apps/api/src/modules/([^/]+)/.+', pathNot: ['^apps/api/src/modules/$1/', '^apps/api/src/modules/[^/]+/index\\.ts$'] },
    },
    {
      name: 'web-feature-internals-are-private',
      comment: 'Import another web feature only through its index.ts (or server/index.ts).',
      severity: 'error',
      from: { path: '^apps/web/src/features/([^/]+)/' },
      to: {
        path: '^apps/web/src/features/([^/]+)/.+',
        pathNot: ['^apps/web/src/features/$1/', '^apps/web/src/features/[^/]+/index\\.ts$', '^apps/web/src/features/[^/]+/server/index\\.ts$'],
      },
    },
    {
      name: 'pages-use-feature-public-api',
      comment: 'Pages in app/ compose features through their index.ts / server/index.ts only.',
      severity: 'error',
      from: { path: '^apps/web/src/app/' },
      to: { path: '^apps/web/src/features/[^/]+/.+', pathNot: ['^apps/web/src/features/[^/]+/index\\.ts$', '^apps/web/src/features/[^/]+/server/index\\.ts$'] },
    },
    {
      name: 'core-has-no-business-logic',
      comment: 'core/ must not depend on feature modules. Use a port (interface + token) that a module implements.',
      severity: 'error',
      from: { path: '^apps/api/src/core/' },
      to: { path: '^apps/api/src/modules/' },
    },
    {
      name: 'no-concrete-adapters-in-modules',
      comment: 'Inject the port (e.g. SMS_PORT from src/integrations), never a *.adapter.ts.',
      severity: 'error',
      from: { path: '^apps/api/src/modules/' },
      to: { path: '^apps/api/src/integrations/.+\\.adapter\\.ts$' },
    },
    {
      name: 'domain-is-pure',
      comment: 'packages/domain holds pure rules: no frameworks, database, network or app code.',
      severity: 'error',
      from: { path: '^packages/domain/src/' },
      to: { path: ['@nestjs', '^next', '@prisma', 'react', '^apps/', 'node:(fs|http|https|net|child_process)'] },
    },
    {
      name: 'contracts-depend-on-nothing',
      comment: 'packages/contracts may only use zod.',
      severity: 'error',
      from: { path: '^packages/contracts/src/' },
      to: { path: '^(apps|packages/(domain|ui|api-client))/' },
    },
    {
      name: 'apps-do-not-import-each-other',
      severity: 'error',
      from: { path: '^apps/(web|api)/' },
      to: { path: '^apps/(web|api)/', pathNot: '^apps/$1/' },
    },
    {
      name: 'web-does-not-call-the-database',
      severity: 'error',
      from: { path: '^apps/web/' },
      to: { path: ['@prisma', 'pg$'] },
    },
    {
      name: 'no-circular',
      comment: 'Circular imports make modules impossible to change independently.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['node_modules', 'dist', '\\.next', 'generated', '__tests__', '\\.spec\\.tsx?$', 'vitest\\.config'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'apps/web/tsconfig.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'require', 'node', 'default', 'types'] },
  },
};
