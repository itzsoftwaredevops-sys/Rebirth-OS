# Contributing to REBIRTH OS

REBIRTH OS is developed sequentially across nine phases using strict engineering, security, and evidence discipline.

## Engineering Standards

- **TypeScript Strict Mode:** All application code must compile cleanly under TypeScript strict mode.
- **Modular Monolith:** Maintain explicit module and service boundaries; avoid premature microservices.
- **Database-Enforced Security:** Never rely on hidden frontend controls for access control. Enforce role-based access and tenant isolation in Firestore Security Rules.
- **Spark Plan Discipline:** Do not introduce paid infrastructure (Cloud Functions, Cloud Run, paid AI APIs, or paid storage) without explicit project approval.
- **No Fabricated Data:** Never commit fabricated research data, pilot metrics, environmental claims, or mock credentials.
- **No Committed Secrets:** Never commit `.env` files, service account keys, or private API keys.

## Commit Convention

Use conventional commits (`one fix = one commit`):

```text
<type>: <clear short description>
```

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `security`.

## Quality Gates

Before merging any code change:

1. Production build passes.
2. TypeScript type checks pass.
3. Unit, integration, and Firestore Security Rules tests pass.
4. No critical security vulnerabilities or unused code remain.
5. Documentation reflects the actual change.
