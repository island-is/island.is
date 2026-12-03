# Example mock scenarios

Examples for the local mock system (see
`libs/application/docs/mock-system/README.md`).

- `eligible`: data example, the eligibility check succeeds.
- `no-active-application`: error example, the eligibility check fails with 404.

Use one with:

```
node scripts/application-dev.mjs mock set ConfirmJobSearch eligible
```
