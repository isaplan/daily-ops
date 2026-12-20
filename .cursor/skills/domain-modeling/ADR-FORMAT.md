# ADR Format (Daily Ops)

ADRs append to root **`DECISIONS.md`** (append-only). Do **not** create `docs/adr/`.

Period-cache domain (day→week→month→year / Revenue / Labor / COGS / Staff): **`PERIOD_CACHE_ADR.md`** is sole authority (L1–L4) — do not duplicate that domain into `DECISIONS.md` without an explicit supersede note.

## Numbering

Scan `DECISIONS.md` (and `PERIOD_CACHE_ADR.md` if relevant) for the highest `ADR-NNN` and increment by one. Format: `## ADR-0NN — Short title`.

## Template (match existing DECISIONS.md)

```md
## ADR-0NN — {Short title of the decision}

**Status:** Accepted (YYYY-MM-DD)

**Context:** {Why this came up; what was broken or ambiguous.}

**Decision:** {What we locked.}

**Consequences:** {Downstream effects / what we refuse.}

**Related:** ADR-004, ADR-013 {+ others as required}
```

Keep it short. Optional **Considered Options** only when rejected alternatives matter.

## When to offer an ADR

All three must be true:

1. **Hard to reverse** — meaningful cost to change later
2. **Surprising without context** — a future reader will wonder why
3. **Real trade-off** — genuine alternatives; you picked one for reasons

If any is missing, skip the ADR.

## Compliance gate (Daily Ops metrics)

Before accepting an ADR that touches Daily Ops metrics / GET / cache:

1. Name the **write path** (snapshot / Finance seal / assumptions refresh).
2. Name the **cache profile + cascade** (ADR-013) — or a dated transitional GET with supersede deadline.
3. Name the **GET path** = read-cache only.
4. If sealed Finance exists for the period → that number is truth (ADR-020 / ADR-022).
5. `Related:` must include **ADR-004 and ADR-013** when the ADR affects dashboard/KPI reads.
6. Update `@adr-ref` + metadata on every file in the apply map (RULE #11).

**Omitting 013 on a Daily Ops GET surface → reject / supersede.**

## Precedence (do not contradict)

Rank 1 data plane (004→006→010→013) wins over formula/domain ADRs. See `DECISIONS.md` § ADR precedence.
