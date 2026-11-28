# Adding a new feature module

Copy the layout of `apps/api/src/modules/identity` (API) and `apps/web/src/features/auth` (web).

1. **Contracts:** `packages/contracts/src/<module>/` with schemas and `routes.ts`. Export them from `src/index.ts`.
2. **Rules:** if there is real business logic, put it as pure functions in `packages/domain/src/<rule>/` with a `.spec.ts` (100% coverage required).
3. **Data:** create `apps/api/prisma/schema/<module>.prisma` and put `// owner: <module>` at the top. Reference other modules' rows by ID only. Run `pnpm --filter @r2t/api db:migrate`.
4. **API module:** `apps/api/src/modules/<module>/`, containing:
   - `README.md`
   - `index.ts`
   - `<module>.module.ts`
   - `<module>.facade.ts`
   - `<module>.config.ts`
   - `api/`, `use-cases/`, `infrastructure/`, `events/`, `__tests__/`

   Register it in `src/app.module.ts`.
5. **Web feature:** `apps/web/src/features/<module>/`, containing:
   - `index.ts`
   - `server/index.ts` (if needed)
   - `components/`, `hooks/`
   - `README.md`

   Pages in `src/app/` only compose it.
6. **Check:** `pnpm check` must pass before pushing.
