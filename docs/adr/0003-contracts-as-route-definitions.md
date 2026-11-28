# 0003 — Shared route definitions instead of OpenAPI code generation

**Status:** accepted · 2026-11-14 (supersedes the OpenAPI-codegen idea in ARCHITECTURE.md §10)

**Context.** We want web and API unable to disagree on request/response shapes.

**Decision.** Every endpoint is defined once in `packages/contracts` (`defineRoute({ method, path, body, response })` with Zod schemas).
- The API controller uses the route's `path` and validates with its `body`.
- `packages/api-client` builds a typed call from the same definition and validates responses at runtime.

**Consequences.** No generation step and nothing to keep in sync: a contract change is a compile error wherever it matters. OpenAPI docs can still be produced later from the same Zod schemas (`z.toJSONSchema`) for partners.
