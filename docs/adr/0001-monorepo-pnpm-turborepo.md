# 0001 — Monorepo with pnpm + Turborepo

**Status:** accepted · 2026-11-14

**Context.** Web (Next.js) and API (NestJS) share data shapes and business rules. Separate repos would let them drift.

**Decision.** One repo with pnpm workspaces and Turborepo. Shared code lives in `packages/` (`contracts`, `domain`, `api-client`, `ui`, `config`).

**Consequences.** One PR can change the contract and both sides together, and TypeScript catches mismatches. Turborepo only rebuilds and tests what a change affects.
