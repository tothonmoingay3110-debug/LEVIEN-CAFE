# Vibe Host migration status

## Environment and data

- Staging: https://levien-cafe-staging.n2.tinhgon.xyz
- Application: `cmxwqtzcqfsut0i5fp93lzuet`; PostgreSQL: `cmxynzubnk0dn0i5fovl92gzm`.
- Database uses the Vibe Host private network; do not enable unrestricted external access.
- Restored 77 application/auth tables and 14,541 records, with constraints, triggers, indexes and 24 business functions. Original export: 87 tables including Storage metadata, retained in the private migration archive.
- Source business counts rechecked: 135 products, 13 categories, 5 orders, 11 order items, 9 auth users, 6 customer profiles.
- Original image bytes have NOT been migrated. The owner approved placeholders. Original Storage URLs are preserved in the database and mapped to placeholders when serving responses.
- Do not delete the source Supabase project: the original images are still there and production cutover is not complete.

## Verified on staging

- Production smoke suite: public pages, database health, API authorization and public-display privacy.
- Owner login and catalog/orders/customers/staff/loyalty/gift-card/report reads.
- Customer HTTP: correct/incorrect password, local HttpOnly session cookie, verified membership, admin access denial, favorites CRUD, password change, old-session revocation, sign-out and SSE readiness. Test customer removed.
- Transactional rollback tests: account/profile, unverified membership, checkout RPC and totals, status changes and analytics RPC. No committed test orders.
- Upload: invalid image rejection, authenticated upload, byte-exact PostgreSQL readback, unauthorized denial, exact test-image cleanup.
- Desktop 1440px/mobile 390px: home, menu, sign-in; no JS errors, overflow, broken images or Supabase requests observed. Analytics writes intercepted in browser tests to avoid test telemetry pollution.
- `npm run test:postgres`: 15 unit tests; `npm run typecheck`: passes.

## Remaining production gates — NOT complete

1. Supply Resend credentials and real verified sender/recipient configuration on Vibe Host. `RESEND_API_KEY` is absent and existing email addresses are placeholders. Real sign-up/recovery currently fails closed with `Account email delivery is not configured.` No signup/verification delivery end-to-end claim is made.
2. Online payment/gift-card purchasing remains disabled as configured. If enabling, supply Stripe secret/webhook keys and test webhooks before enabling either public flag. No live/test charge has been performed.
3. Cleanup deployment `af2a21c` is verified: migration/fixture endpoints return 404; both migration enable flags remain false. Keep these endpoints removed.
4. Smoke and authenticated read checks pass again on `af2a21c`. Expanded browser checks cover 12 public/account routes at 1440px and 390px with zero Supabase requests, page errors or broken images. They detected mobile registration overflow caused by intrinsic-width name inputs; the regression check now fails on overflow and broken images. Recheck the CSS fix after deployment. Fixture tests are historical evidence; their endpoints are intentionally removed, not production features.
5. Confirm current source/target business data at cutover, take a target backup, and perform domain/HTTPS cutover only with authorized DNS access. The production domain has NOT been moved in this task.

## Operational notes

- Runtime data, auth sessions and image uploads use PostgreSQL, not Supabase. The Supabase package is retained only as a development-time TypeScript contract, not a runtime client.
- Auth uses one-use hashed email tokens and hashed session tokens with secure HttpOnly cookies. Staff roles and verified-email membership checks are retained.
- Order SSE polls revisions in PostgreSQL; streams reconnect at 60 seconds to recheck route authorization. Catalog refreshes while visible.
- Uploaded images are bytea records in `levien_assets.images`, so database backups must include that schema plus `auth.web_sessions`/`auth.web_tokens` when appropriate. Backups contain sensitive data; keep private and verify restoration.
- Test fixture code and migration import endpoints must never be re-enabled on production. Migration metadata under `lib/postgres` contains schema only, no customer data.
- Cloudflare read-only OAuth confirms the zone currently has no Worker routes. DNS still points the apex to proxied `100::`; Vibe Host reports no attached custom domains. Do not change DNS until Vibe domain attachment, TLS and final data consistency are ready. Resend OAuth still requires authorization; no API key has been obtained.
