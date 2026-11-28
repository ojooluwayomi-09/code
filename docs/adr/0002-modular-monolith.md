# 0002 — Modular monolith in NestJS

**Status:** accepted · 2026-11-14

**Context.** A small team needs to move fast but change features independently.

**Decision.** One NestJS app split into feature modules with enforced boundaries: a public `index.ts`, own tables, events for side effects, ports for external services. One Docker image runs as `ROLE=http` or `ROLE=worker`.

**Consequences.** Simple to run on one Hostinger VPS. Any module can later move to its own service because its boundary is already clean. Boundaries are checked by dependency-cruiser and `check-model-ownership` in CI.
