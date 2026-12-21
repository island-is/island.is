# VMST Client

## About

This library implements a client to use VMST APIs

### Import into other NestJS modules

Add the service to your module imports:

```typescript
import { VMSTModule } from '@island.is/clients/vmst'

@Module({
  imports: [
    VMSTModule.register({
      xRoadBasePath: XROAD_BASE_PATH,
      xRoadClient: XROAD_CLIENT,
      apiKey: VMST_API_KEY,
    }),
  ],
})
```

Then you'll have access to VMST APIs:

```typescript
import { UnionApi } from '@island.is/clients/vmst'

@Injectable()
export class SomeService {
  constructor(private unionApi: UnionApi) {}

  async getUnions(): Promise<Union[]> {
    const { unions } = await this.unionApi.unionGetUnions()

    if (unions) {
      return unions
    }

    // ....
  }
}
```

## Reading errors

`readVmstError(error: unknown)` normalizes failed HTTP responses, wrapped client
errors and already decoded bodies without depending on a particular fetch
implementation. Its result has a `kind` discriminator:

- `field-validation`: validated `errors: Record<string, string[]>` from a
  400/422 ProblemDetails body.
- `rejection`: a string-valued body `status` and `id: null`, including the
  observed HTTP 500 rejections. This classification does not establish that
  the message is a recognized business rule.
- `unknown`: unrecognized or unreadable response data. Generic HTTP 500
  ProblemDetails remain unknown.

Numeric `httpStatus` is separate from the body message. A format-checked
`traceId` is included when available. Raw Responses are read from a clone.
The non-production fetch wrapper keeps the decoded body in a non-enumerable
`body` property for normalization, not for logging.

Do not log the normalized object wholesale or display raw upstream messages:
field errors and rejection messages may contain submitted personal data.
Consumers must explicitly map recognized messages to local codes and safe
localized text, and retain a generic fallback for everything else. See the
[parental leave v1 reference](../../application/templates/parental-leave/README.md#observed-upstream-error-objects)
for observed responses and application-specific handling.

## Code owners and maintainers

- [Aranja](https://github.com/orgs/island-is/teams/aranja/members)
