# Clients Fishing License v2

This library was generated with [Nx](https://nx.dev).

## Running unit tests

Run `nx test clients-fishing-license-v2` to execute the unit tests via [Jest](https://jestjs.io).

## About

Client for the fishing license service published by STAV over X-Road
(`STAV-Protected/veidileyfi-v1`). It replaces `clients-fishing-license`, which
is still used while the `isFishingLicenseV2Enabled` feature flag is off.

| Environment variable                   | Default (dev only)                              |
| -------------------------------------- | ----------------------------------------------- |
| `FISHING_LICENSE_V2_XROAD_PROVIDER_ID` | `IS-DEV/GOV/10115/STAV-Protected/veidileyfi-v1` |
| `XROAD_FISHING_LICENSE_V2_SCOPE`       | `["@stav.is/veidileyfi"]`                       |

No production X-Road id has been provided yet, so
`FISHING_LICENSE_V2_XROAD_PROVIDER_ID` is empty in prod. Keep the feature flag
off there until it is set.
