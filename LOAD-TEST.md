# Panchami Sarees capacity check

## Scope

The built Cloudflare Worker ran in local Miniflare 4.20260730.0 with a fresh, nonpersistent D1 database and outbound Worker calls blocked. It used 50 synthetic products, one shared 1,264,728-byte photo and independent checkout IDs and customers. No load traffic went to the public domains. One burst per size, no think time. These are local observations, not a production SLA or a sustained traffic benchmark.

| Operation | Concurrent | Errors | p95 seconds |
|---|---:|---:|---:|
| Catalogue | 250 | 0 | 2.14 |
| Catalogue | 500 | 45 | 8.81 |
| Photo | 50 | 0 | 13.31 |
| COD submit | 10 | 0 | 0.60 |
| COD submit | 25 | 0 | 1.68 |
| COD submit | 50 | 0 | 3.10 |
| COD submit | 100 | 0 | 5.67 |
| COD submit | 250 | 0 | 14.22 |
| COD submit | 500 | 0 | 28.74 |
| Shopping session | 10 | 0 | 4.27 |
| Shopping session | 25 | 0 | 9.68 |
| Shopping session | 50 | 0 | 19.50 |
| Shopping session | 100 | 3 | 37.71 |

A session fetched the catalogue, one photo, payment options and a quote, placed a COD order and fetched tracking. No browser rendering or full image gallery was simulated. Local connection refusals and socket errors occurred at the largest catalogue and session bursts. The results include local client and simulator overhead. They do not establish where live Cloudflare would saturate.

In a mixed burst of 150 catalogue reads, 25 photos and 25 purchases, all succeeded but checkout p95 reached 12.30 seconds. Across the final burst and session runs all 1,142 committed purchases matched customer counts, reservations, receipts, queued messages and recipients. A separate 48-client contention test stopped at 32 available pieces.

## Email operations

The Gmail queue commits with the order when Gmail is the active provider. A failed send acknowledgement schedules up to five retries with increasing delays. A zero remaining quota pauses dispatch. Monitor Orders for offline, failed or delayed notifications. The simulated bridge verified 54 stage notifications and did not send actual email. Acceptance does not verify placement in an inbox.

Before a large promotion, test on separate Cloudflare staging infrastructure with its own D1, disabled outbound email and a representative image mix. Prioritize smaller responsive photos and CDN caching. Check sender quota before promising immediate updates.

## Repeat locally from the repository root

Use Node 26 with npm. The following uses only an isolated local simulator. No deployment is needed.

```powershell
node scripts/cloudflare.mjs
npm install --prefix dist/tools miniflare@4.20260730.0 --no-fund --no-audit
$env:MF_PATH=(Resolve-Path dist/tools/node_modules/miniflare).Path
node scripts/load-test.mjs
node scripts/load-test.mjs --sessions
node scripts/test-multi.mjs
```
