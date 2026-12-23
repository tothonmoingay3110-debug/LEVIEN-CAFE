# Vibe Host migration status

## Environment and data

- Staging: https://levien-cafe-staging.n2.tinhgon.xyz
- Application: `cmxwqtzcqfsut0i5fp93lzuet`; PostgreSQL: `cmxynzubnk0dn0i5fovl92gzm`.
- Database uses the Vibe Host private network; do not enable unrestricted external access.
- Restored 77 application/auth tables and 14,541 records, with constraints, triggers, indexes and 24 business functions. Original export: 87 tables including Storage metadata, retained in the private migration archive.
- Source business counts rechecked: 135 products, 13 categories, 5 orders, 11 order items, 9 auth users, 6 customer profiles.
- Image recovery was resumed at the owner's request: 132/135 product records now use local Vibe media. Local image archives and generated assets were located; 179 distinct historical Storage objects were matched by byte size/checksum, transferred and verified by SHA-256 readback. `legacy-image-url-map.json` resolves recovered historical URLs (including the logo and coffee promotion) to Vibe media while preserving stored source URLs. Some earlier product restorations were upgraded to their exact previously-published file when discovered; transfer count is not product count.
- Four referenced original files remain unavailable: `product/620bc644-8149-4b22-b70e-ee7fd753e681.webp` (used by two Fried Fish Balls records), `about/a06454c9-ea5b-4616-869d-ccc9f6b6d828.webp`, `promotionAd/6331b13a-bf55-431b-9cf6-b322bb7a6d0f.webp`, `promotionMobile/538cc2ec-2c24-4015-8ae6-aaf943ee19e7.webp`. Fresh GETs all return HTTP 402 `exceed_cached_egress_quota`; no exact local copy was found in the inspected project/image archives. Popcorn Shrimp had a null source image; it is not a failed transfer. Do not invent replacements or enable spending to bypass this gate.
- Do not delete the source Supabase project: the original images are still there. Their migration remains deferred by the owner.

## Verified on staging

- Production smoke suite: public pages, database health, API authorization and public-display privacy.
- Owner login and catalog/orders/customers/staff/loyalty/gift-card/report reads.
- Customer HTTP: correct/incorrect password, local HttpOnly session cookie, verified membership, admin access denial, favorites CRUD, password change, old-session revocation, sign-out and SSE readiness. Test customer removed.
- Transactional rollback tests: account/profile, unverified membership, checkout RPC and totals, status changes and analytics RPC. No committed test orders.
- Upload: invalid image rejection, authenticated upload, byte-exact PostgreSQL readback, unauthorized denial, exact test-image cleanup.
- Desktop 1440px/mobile 390px: home, menu, sign-in; no JS errors, overflow, broken images or Supabase requests observed. Analytics writes intercepted in browser tests to avoid test telemetry pollution.
- `npm run test:postgres`: 15 unit tests; `npm run typecheck`: passes.

## Remaining production gates — NOT complete

1. Resend OAuth is connected. The existing `leviencafe.com` domain is verified in `us-east-1`; a domain-restricted sending-only key was transferred privately to Vibe Host. Real HTTP email-flow tests passed: signup, unverified-login rejection, confirmation, verified membership, one-use token replay rejection, recovery, password change, old-session revocation, old-password rejection, new-password login and sign-out. Messages used Resend's simulated recipient, not a customer. Exact synthetic auth/profile records were removed through a guarded private startup task; no fixture remains. Temporary startup maintenance is removed after verification.
2. Online payment/gift-card purchasing remains disabled as configured. If enabling, supply Stripe secret/webhook keys and test webhooks before enabling either public flag. No live/test charge has been performed.
3. Cleanup deployment `af2a21c` is verified: migration/fixture endpoints return 404; both migration enable flags remain false. Keep these endpoints removed.
4. Expanded browser checks pass on deployed `4d569e9`: 12 public/account routes at 1440px and 390px with zero Supabase requests, page errors, overflow or broken images. Mobile registration overflow caused by intrinsic-width name inputs is fixed; the regression check now fails on overflow and broken images. Fixture tests are historical evidence; their endpoints are intentionally removed, not production features.
5. Domain cutover is now active: both `leviencafe.com` and `www.leviencafe.com` have valid HTTPS and database health 200 on Vibe Host. Live-domain smoke, authenticated admin reads and 12 desktop/mobile browser routes pass, with zero observed Supabase requests. Online ordering remains false and POST `/api/orders` rejects requests with the closed message. Target backup and restore verification is still outstanding; the source export remains retained privately. Canonical URL deployment is being verified separately.

Latest content verification: all 77 imported tables / 14,541 rows match the source in both row counts and ordered-row content checksums, with zero differences. Verified after synthetic email-flow cleanup on deployment job `cmxyzbczskhlu0i5fcymne33i`. Source data and original image bytes remain untouched.

## Operational notes

- Owner subsequently approved AI replacements rather than waiting for Supabase. Built-in Imagegen produced five versioned assets under `public/generated/restored-ai-v1` (fish balls, cafe concept, separate desktop/mobile franchise campaigns and popcorn shrimp). Four inaccessible legacy URLs now resolve to these local assets; Popcorn Shrimp's previously null image was updated through the authenticated compare-and-set endpoint. Deployment `cmxzjhsdglje90i5fgik75nxa` succeeded; all four static assets return image/png 200 and live catalog traversal finds zero placeholder URLs. Ordering remains false. Original inaccessible bytes are now an optional archive recovery, not a required runtime dependency; no billing limits were changed. These assets are illustrative AI images, not actual-premises photographs.

- Drink presentation fix deployed in job `cmxzj5040lil20i5f5nva1217`: existing transparent PNG cutouts are byte-preserved in Vibe media, with alpha bounds measured ahead of time and SVG view boxes centering the complete cup over the same coffee backdrop for every drink category. 70 presentation names include catering variants; all 69 currently active drink records have a presentation. Live checks and screenshots for egg coffee, caramel coffee, salted caramel coffee, strawberry matcha and orange juice pass at 1440px, 390px and 375px (zero measured horizontal center error/overflow). Original color/logo pixels were not regenerated. Online ordering remains false and the order API rejects requests.

- Canonical `NEXT_PUBLIC_SITE_URL=https://leviencafe.com` deployment job `cmxzfx90jl7sf0i5fapycle6j` succeeded (version 20). Post-deployment live-domain smoke, owner API reads and all 12 browser routes at desktop/mobile passed again, with zero page errors, overflow, broken images or observed Supabase requests. Ordering is still false and order creation returns the explicit closed response. No temporary fixture endpoints or startup maintenance remain.

- Runtime data, auth sessions and image uploads use PostgreSQL, not Supabase. The Supabase package is retained only as a development-time TypeScript contract, not a runtime client.
- Auth uses one-use hashed email tokens and hashed session tokens with secure HttpOnly cookies. Staff roles and verified-email membership checks are retained.
- Order SSE polls revisions in PostgreSQL; streams reconnect at 60 seconds to recheck route authorization. Catalog refreshes while visible.
- Uploaded images are bytea records in `levien_assets.images`, so database backups must include that schema plus `auth.web_sessions`/`auth.web_tokens` when appropriate. Backups contain sensitive data; keep private and verify restoration.
- Test fixture code and migration import endpoints must never be re-enabled on production. Migration metadata under `lib/postgres` contains schema only, no customer data.
- Cloudflare Worker custom-domain binding was detached, not the Worker itself. Apex A is `103.110.128.248`, DNS only, TTL 300; www CNAME points to apex, DNS only. Email DNS records were preserved. Vibe Host confirms both domains active with SSL and the apex primary.
- Browser dashboard control remains unavailable due to a missing integration module. Headless live-site regression testing works. Do not extract browser cookies or call undocumented dashboard endpoints to work around dashboard access.
