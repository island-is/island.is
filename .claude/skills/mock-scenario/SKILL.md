---
name: mock-scenario
description: Generate or edit a local mock scenario (`*.scenario.json`) for an application-system template, from the template's real data providers. Use when someone wants to test an application with fake agency data (age, children, licenses, rental agreements...) or a persona such as "no license" or "under 18".
argument-hint: <application type, e.g. ExampleCommonActions> [persona description]
disable-model-invocation: true
---

# Mock scenario generator

Writes `libs/application/templates/<...>/mocks/<id>.scenario.json` for the
local mock system. Read `libs/application/docs/mock-system/README.md`
first if you have not: it describes how scenarios work (replace mode, action
ids, `{{nationalId}}`, hot reload, selection file).

Argument: the application type (the `ApplicationTypes` **value**, e.g.
`ExampleCommonActions`, not the enum key `EXAMPLE_COMMON_ACTIONS`) and
optionally a persona in plain words ("two kids, one is 17", "no license",
"registry lookup fails"). If the persona is missing, ask for it in one
question.

## 1. Find the template and its providers

1. Locate the template: grep `libs/application/templates` for the type in
   `template.ts` (`type: ApplicationTypes.<X>`).
2. List every provider a role runs: the `api: [...]` arrays in
   `stateMachineConfig.states.*.meta.roles[*]`. Follow each identifier to its
   `defineTemplateApi({ action, namespace?, ... })` (in the template or in
   `libs/application/types/src/lib/template-api/`).
3. The **action id** is `namespace.action`, or just `action` when there is no
   namespace. Get it exactly right: a wrong id is silently ignored and the
   real service is called. Mention if `externalDataId` differs; the scenario
   key is the action id, not the external data id.
4. Find what each action returns: the service method in
   `libs/application/template-api-modules/src/lib/modules/**` (the method
   named by `action`). The scenario `response` must match its return type
   (and what the form reads from `externalData.<id>.data`).
5. Check how the form and `dataSchema`/state guards use the data (grep the
   template for the external data id) so values drive the right branch.

If the template has an existing scenario in its `mocks/` folder, build the
new one from it instead of starting from scratch.

## 2. Write the scenario

Shape (validated by zod in `applicationMockScenarios.service.ts`):

```json
{
  "applicationType": "ExampleCommonActions",
  "name": "Short name",
  "description": "Who this person is, and what is NOT mocked",
  "actions": {
    "NationalRegistryV3.nationalRegistry": { "success": true, "response": {} },
    "SomeNamespace.failing": {
      "success": false,
      "error": { "title": "...", "summary": "...", "statusCode": 404 }
    }
  }
}
```

Rules:

- File: `<kebab-id>.scenario.json` in a `mocks/` folder next to the template.
  The id is the filename unless `id` is set.
- Use `{{nationalId}}` for the person's own national id so the scenario works
  for any logged-in Gervimaður.
- Only use obviously fake data: names like "Mock Tenant", `@example.com`
  emails, `9999999` phone numbers, reserved test kennitölur only if one is
  needed for another party. **Never use real people's data** (names,
  national ids, addresses) from prod, tickets or chats.
- Keep derived fields consistent (`age` vs `birthDate`, totals vs items,
  dates relative to today).
- **Mock the minimum.** Default to leaving a provider real. Unmocked
  providers run for real, and the real call is the best test. Add a provider
  only if (a) the persona is about the data it returns, or (b) the real call
  cannot work for the Gervimaður (data the agency does not have for them) or
  cannot work at all (API not ready, no test environment). A request like
  "no license" mocks the license provider and nothing else. Do not mock
  providers just because they exist or to produce a "complete" scenario.
- Only a request for a full "happy path" persona ("works end to end", "eligible
  tenant") justifies mocking every provider the real Gervimaður would fail
  on. Even then, test the doubtful ones: if a provider is likely to work with
  real data (e.g. user profile), leave it real and say so.
- If it is unclear whether a provider needs mocking, do not guess: list the
  providers, say which you plan to mock and why, and ask before writing.
- Replace mode skips validation inside the provider (e.g. the age >= 18 check
  in `NationalRegistryV3.nationalRegistry`). If the persona is meant to be
  rejected by such a check, read the provider and write the **failure** the
  provider would return instead of a success with bad data.
- Failure `error` shape: copy the title/summary the real provider would give
  (look in its error handling), or use a plausible one.

## 3. Verify

1. Run the scenario file through a quick check: valid JSON, every action id
   appears in a `defineTemplateApi` you found in step 1, and no key is unknown
   (list any you could not match and ask).
2. `node scripts/application-dev.mjs mock list` should show it.
3. Prettier: `npx prettier --check <file>`.

## 4. Report

Tell the user:

- the file path and the scenario id;
- every provider found, split into mocked (with the reason for each) and left
  real, so the user can ask for any to be added or removed;
- any validation the mock bypasses (and a failure scenario if you added one);
- how to use it: `node scripts/application-dev.mjs mock set <Type> <id>`, then
  start the application; `mock clear` to go back to real services.

Do not commit unless asked. Do not edit the selection file yourself.
