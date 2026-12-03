# Estates Client

NestJS client library for the Syslumenn (District Commissioners) `islandisestatepages` API, accessed via X-Road.

## Overview

This client exposes estate-related endpoints from the Syslumenn X-Road service. It uses the hey-api generated client (`gen/fetch`), configured with `client.setConfig` and a `createEnhancedFetch` token-exchange fetch.

## Prerequisites

- Local X-Road security server proxy running on `localhost:8081`
- `XROAD_CLIENT_ID` environment variable set (for `update-openapi-document`)
- IDS (Identity Server) configured for token exchange (autoAuth)

## X-Road Path

| Environment | Path                                                     |
| ----------- | -------------------------------------------------------- |
| dev         | `IS-DEV/GOV/10016/Syslumenn-Protected/IslandMinarSidur`  |
| staging     | `IS-TEST/GOV/10016/Syslumenn-Protected/IslandMinarSidur` |
| prod        | `IS/GOV/5512201410/Syslumenn-Protected/IslandMinarSidur` |

## Generating the API client

```bash
# 1. Fetch the OpenAPI spec from the live X-Road proxy
nx run clients-estates:update-openapi-document

# 2. Generate TypeScript client from the spec
nx run clients-estates:codegen/backend-client
```

## Usage

Import `EstatesClientModule` in your NestJS domain module and inject `EstatesClientService`:

```typescript
import { EstatesClientModule } from '@island.is/clients/estates'

@Module({
  imports: [EstatesClientModule],
})
export class MyDomainModule {}
```

Register `EstatesClientConfig` in `apps/api/src/app/app.module.ts` under `ConfigModule.forRoot()`.

## Configuration

| Env var              | Default (dev)                                           |
| -------------------- | ------------------------------------------------------- |
| `XROAD_ESTATES_PATH` | `IS-DEV/GOV/10016/Syslumenn-Protected/IslandMinarSidur` |

## Notes

- `gen/fetch/` is generated from `src/clientConfig.json` by `codegen/backend-client` — don't edit it by hand.
- Token exchange requests `DistrictCommissionersScope.estatesScope` (`@syslumenn.is/danarbu`).
