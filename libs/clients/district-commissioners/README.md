# clients-district-commissioners

Client for Sýslumenn's `IslandMinarSidur` X-Road service
(`XROAD_DISTRICT_COMMISSIONERS_API_PATH`, e.g.
`IS-DEV/GOV/10016/Syslumenn-Protected/IslandMinarSidur`), configured by
`DistrictCommissionersClientConfig`. Each API has its own module and
exchanges the user's token for its own scope (`createApiProvider()`):

| Module                                          | Endpoints                                                                              | Scope                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------- |
| `DistrictCommissionersHomeLodgingsClientModule` | `GET` and `POST /api/IslandISHeimagistingar` (home lodgings and their overnight stays) | `@syslumenn.is/heimagisting` |
| `DistrictCommissionersLicensesClientModule`     | `GET /RettindiFyrirIslandIs/RettindiFyrirIslandIs` and `…/{audkenni}` (licenses)       | `@syslumenn.is/starfsleyfi`  |
| `PCardClientModule`                             | `GET /api/StaediskortaMal/GetStaediskortToken` (disability parking card, stæðiskort)   | `@syslumenn.is/staediskort`  |

The `@syslumenn.is/heimagisting` scope is seeded in
`libs/auth-api-lib/seeders/data/scope-syslumenn-heimagisting.ts` and granted
to `@island.is/clients/application-system`.

## OpenAPI document

`src/clientConfig.json` is generated from the upstream
`Syslumenn-Protected/swagger` document and is not edited by hand. The
`update-openapi-document` target filters it down to the endpoints above and
the schemas they reference. To use another endpoint of the service, add its
path to that filter. To refresh the document, start the X-Road proxy
(`./scripts/run-xroad-proxy.sh`) and run
`yarn nx run clients-district-commissioners:update-openapi-document`, then
`codegen/backend-client`.

## Testing locally

Gervimaður Færeyja (`0101302399`, phone `010-2399` on the dev identity server)
has one home lodging, `HG00016707`, in IS-DEV.

## Running unit tests

Run `nx test clients-district-commissioners` to execute the unit tests via
[Jest](https://jestjs.io).
