# My Pages app shell

The shell around My Pages: layout, header, sidemenu, search and dashboard. Feature screens are not here; they're module libraries in `libs/portals/my-pages/` (see its AGENTS.md for registration and visibility rules).

- The NX project is named `service-portal`, not `portals-my-pages` (`yarn nx serve service-portal`).
- Contentful namespaces keyed by path set nav and dashboard order and Dashboard V2's featured cards, but only among items the code already shows (`useDynamicRoutes` in `libs/portals/my-pages/core`, `src/screens/Dashboard/DashboardV2/useDashboardNav.ts`).
- `navigationJsonPlugin.ts` builds `/minarsidur/navigation.json` by running every module's `routes()`/`companyRoutes()` at build time with a stub user (all scopes), an Apollo client with no network, and each feature flag turned off in turn, so `routes()` must not depend on fetched data to decide which paths exist. If that run fails, the build warns and leaves out navigation.json, and the Notion sync (`cms-importer` `my-pages-notion`) fails until it's fixed.
