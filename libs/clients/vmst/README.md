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

The result also carries `raw`: the decoded upstream body, the response text
when it is not JSON, or the name, message and stack of an error that has no
response. It is meant for logging by the caller. Field errors and rejection
messages may contain submitted personal data, so log `raw` only to a
destination approved for it. Whether to display an upstream message is the
consumer's decision: map recognized messages to local codes and localized
text first, and keep a generic fallback for failures that are not replies to
the submitted data. See the
[parental leave v1 reference](../../application/templates/parental-leave/README.md#observed-upstream-error-objects)
for observed responses and application-specific handling.

## Code owners and maintainers

- [Aranja](https://github.com/orgs/island-is/teams/aranja/members)
