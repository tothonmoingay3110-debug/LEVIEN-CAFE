# Dependency security remediation

The Vibe Host findings were reproduced against the deployed `e6168be` lockfile:
`npm audit --json` reported 32 affected packages (4 critical, 13 high,
15 moderate). This is a dependency finding, not evidence of a compromise.

## Patched dependency set

| Package | Locked version(s) |
| --- | --- |
| next / eslint-config-next | 16.4.6 |
| react / react-dom / react-server-dom-webpack | 19.3.1 |
| vite | 8.3.8 |
| cross-spawn | 7.1.2 |
| brace-expansion | 1.1.22, 5.1.6 |
| undici | 8.13.1 |
| ws | 8.23.1 |
| js-yaml | 4.3.3 |
| source-map-js | 1.3.0 |
| sharp | 0.35.5, 0.35.6 |
| fflate | 0.7.5 |

Next/React are pinned together. Other vulnerable transitive dependencies were
updated within the existing declared ranges. `fflate` has a narrow 0.7.5
override: satori pins the vulnerable 0.7.3, while its other consumer already
accepts the 0.7 patch series. No forced downgrade of vinext is used.

## Reproducible checks

- `npm run test:security`: checks every nested occurrence of the reported
  package families against reviewed minimum versions. Failed on the old
  lockfile and passes on the patched lockfile.
- `npm audit --json`: zero reported vulnerabilities after the update.
- `npm run test:postgres`: 16 existing backend tests pass.
- `npm run typecheck`: passes.
- `npm run build`: passes on Next.js 16.4.6, including generated routes.
- `node scripts/check-ordering-closed.mjs`: checks the live closed-ordering
  response using empty input that cannot create an order.
- After deployment: run public-route smoke tests, authenticated admin reads,
  desktop/mobile browser checks, and the ordering-closed check again.

No customer records, schema, credentials, payment flags, or ordering setting
are changed by this patch. Uploaded media remain in PostgreSQL; repository
assets remain in the deployment image. Vibe Host's container rescan is a
separate check from npm audit and must not be assumed to pass without its
result.
