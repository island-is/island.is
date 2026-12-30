# Example mock scenarios

Examples for the local mock system (see
`libs/application/docs/mock-system/README.md`). Both mock only
`getReferenceData`; the other providers of this template run for real.

- `reference-data`: data example, the provider succeeds.
- `reference-data-fails`: error example, the provider fails with 500.

Use one with:

```
node scripts/application-dev.mjs mock set ExampleCommonActions reference-data
```
