---
name: domain-modeling
description: Build and sharpen a project's domain model. Use when discussing codebase terminology, writing or editing a GLOSSARY.md, or recording or editing an ADR.
---

# Domain Modeling

Actively build and sharpen the project's domain model as you design. This is the *active* discipline: challenging terms, inventing edge-case scenarios, and writing the glossary and decisions down the moment they crystallise. (Merely *reading* `GLOSSARY.md` for vocabulary is not this skill: that's a one-line habit any skill can do. This skill is for when you're changing the model, not just consuming it.)

## File structure (Daily Ops)

Single-context layout (this repo):

```
/
├── GLOSSARY.md          ← vocabulary only (create lazily)
├── DECISIONS.md         ← append-only ADRs (existing SSOT)
├── PERIOD_CACHE_ADR.md  ← period-cache domain authority (L1–L4)
├── ARCHITECTURE.md
└── …
```

Do **not** create `docs/adr/`. New ADRs append to `DECISIONS.md` (or `PERIOD_CACHE_ADR.md` when the decision is period-cache L1–L4). If a `GLOSSARY-MAP.md` appears later, treat the repo as multi-context per [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).

Create `GLOSSARY.md` lazily when the first term resolves. Never invent a second ADR tree.

## During the session

### Challenge against the glossary

When the user uses a term that conflicts with the existing language in `GLOSSARY.md`, call it out immediately. "Your glossary defines 'cancellation' as X, but you seem to mean Y. Which is it?"

### Sharpen fuzzy language

When the user uses vague or overloaded terms, propose a precise canonical term. "You're saying 'account': do you mean the Customer or the User? Those are different things."

### Discuss concrete scenarios

When domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.

### Cross-reference with code

When the user states how something works, check whether the code agrees. If you find a contradiction, surface it: "Your code cancels entire Orders, but you just said partial cancellation is possible. Which is right?"

### Update GLOSSARY.md inline

When a term is resolved, update `GLOSSARY.md` right there. Don't batch these up: capture them as they happen. Use the format in [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).

`GLOSSARY.md` should be totally devoid of implementation details. Do not treat `GLOSSARY.md` as a spec, a scratch pad, or a repository for implementation decisions. It is a glossary and nothing else.

### Offer ADRs sparingly

Only offer to create an ADR when all three are true:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons

If any of the three is missing, skip the ADR. Use [ADR-FORMAT.md](./ADR-FORMAT.md) (append to `DECISIONS.md`; respect ADR precedence + metrics compliance gate).
