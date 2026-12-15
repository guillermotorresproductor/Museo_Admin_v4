# MEM-01 / MEM-02 — approved architecture, isolated first implementation

Source: official seven-page MMPR membership program and existing administrative courtesy classification. No production data or settings are included in the catalog. Corporate annual billing and one-time founder billing follow the existing catalog; confirm corporate renewal rules and founder benefit renewal before activation. The source does not specify discount percentages, pass expiry, public collection mechanism or inaugural dates. These are null, not zero or unlimited.

## Boundaries
- Production legacy uses museum_id; Development uses organization_id and has existing executive_case_id and municipal receipt. Staging lacks local membership tables and uses institutional bridge. Never apply legacy SQL to Development.
- Do not activate institutional bridge in production until identity, grants and organization binding are validated.
- Candidate SQL is not a deployed migration. It adds receipt storage and checks only; never changes rows. Must validate schema, constraints, receipt normalization and duplicate handling on an isolated production-shaped copy. Existing conflicting rows cause refusal, not automatic repair.
- Before enabling writes: confirm receipt is official and validated; enforce executive approval distinct from submission, tenant-derived actor/status, plan version, price, identity eligibility, terms and benefit allocation in transactional server operations; tighten RLS with tenant-matched child foreign keys; append-only audit and no deletion. Existing frontend direct writes must not be treated as the new authorized workflow.
- Existing organization data remains untouched. No public payment, Stripe, public site, AI, real credentials or actual communications enabled.

## Deliverable
Versioned catalog + pure domain functions and synthetic tests; not yet wired into production UI or database. Benefit balance arithmetic is not a transactional redemption implementation. Next: isolated DB tests, catalog publishing and authenticated server commands, then UI integration. Plan and policy values must be stored per institution, with immutable version snapshots at approval. Use verified organization binding in Development and museum binding in legacy production.
