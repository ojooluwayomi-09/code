# 0007 — Free pilot, then termly school subscriptions (no fee on hire)

**Status:** accepted · 2026-11-14

**Decision.**
- Schools use the product free for the pilot (3–6 months, Lagos first).
- Then termly plans: a free tier with 1 active job, plus paid tiers. Optional paid featured-job boosts.
- Teachers are always free. Gigs carry a 10–15% platform fee.
- No placement fee, because hires would move off-platform.

**Consequences.** A `billing` module owns plans and limits. Other modules only ask `BillingFacade.can(schoolId, action)`. Paid plans stay behind flag `billing.paidPlans`.
