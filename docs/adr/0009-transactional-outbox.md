# 0009 — Transactional outbox for domain events

**Status:** accepted · 2026-11-21 (implemented with the applications slice)

**Context.** Side effects travel between modules as domain events (PROJECT_STRUCTURE R4). For example, when a job is filled, applications declines everyone still waiting, and later notifications will text teachers. Publishing an event straight to listeners would lose it if the process crashed between "saved" and "published", or publish it even though the change rolled back.

**Decision.**
- **Recording:** `EventBus.publish` only *records* the event as an `OutboxEvent` row. Use cases wrap the change and its events in `UnitOfWork.run(...)`, so they commit together or not at all. Repositories that take part use `uow.db`, which joins the current transaction.
- **Delivery:** `OutboxRelay` polls about every second (`OUTBOX_POLL_MS`), locks a batch with `FOR UPDATE SKIP LOCKED` (safe with several API instances), calls `@OnEvent` listeners, and marks each row `publishedAt`.
- **Failures:** a failing listener increments `attempts` and stores `lastError`. After 10 attempts the event is parked for a human to look at.
- **Where it runs:** delivery happens in the HTTP process (`ROLE=http`) because that's where listeners are registered today.

**Consequences.**
- **At-least-once delivery.** Listeners must be idempotent. `ApplicationsRepository.move` only succeeds from the status it read, and `JobClosedListener` re-checks legality.
- **Latency:** up to about one poll interval (around 1 s).
- **When BullMQ consumers arrive in the worker (Phase 3):** the relay should enqueue jobs instead of calling listeners directly, or move to the worker along with the listeners. Never run delivery in a process that has no listeners: events would be marked delivered with nobody listening.
- **Older modules** (identity, teachers, schools) publish after their write rather than inside `UnitOfWork.run`. Their events are still durable once recorded, but there's a tiny crash window between the write and the event. Convert them when next touched.
- **Inspecting events:** `select name, attempts, "lastError" from "OutboxEvent" where "publishedAt" is null;` shows anything stuck.
