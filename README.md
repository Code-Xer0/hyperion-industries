# Hyperion Industries

The public site uses React and Vite with separate Cloudflare Workers for page routing, operator services and public retrieval. The release workflow verifies builds. It does not publish or change DNS.

## Test a release locally

Use Node 24. Install the three locked dependency sets and run the full check before packaging.

```sh
npm ci
npm ci --prefix workers/operator
npm ci --prefix workers/public-mcp
npm run check
node scripts/prepare-release.mjs
node scripts/preview-release.mjs
```

Open [the local preview](http://127.0.0.1:4173). It runs the site router with local files and a read-only media adapter. POST requests, real account access, order placement and outgoing email are unavailable. The preview serves the release selected when the server started. Restart it after packaging a new build.

## Public media

The desktop tour records the live Tal.OS shell in Operator Red Mono with redaction enabled. Pandora shows live component telemetry. The CHR0N.OS 0.2.4 development build indexes copies of public studio material. Mnem.OS Operator 24 uses an isolated starter workspace. Each browser film contains the app viewport only. The reel cuts between the four recordings. Music comes from the Hyperion score. The seven ambient loops use studio artwork. Cerberus shows the live Pi interface and operator portal with network names, account details and findings masked.

The media tests verify checksums, track types, automatic loading budgets and fast-start MP4 layout. The product videos load on request. The gallery and archive keep separate navigation. Victor’s profile bypasses the refreshed shell.

## Release and rollback

Each package in `.release` includes a Worker configuration, compiled static files, a path index and content-addressed media. The index maps original public URLs to immutable objects in the private R2 bucket `hyperion-industries-media`. Keep previous indexes, objects, Worker versions and the existing Pages origin available for rollback.

With Wrangler available, a local packaging check requires no publication.

```sh
wrangler deploy --dry-run --config "$(cat .release/current)/wrangler.toml"
```

An authorized cutover requires an authenticated account, the correct zone, the private bucket, existing service bindings and a recorded rollback version. Run the release assembler with `--upload` only for that cutover. It stages the media before writing the current release pointer. Deploy the generated configuration only after verifying the staged objects. Verify the new URLs, original aliases, 404s, account and intake service status, and a byte range for every film. A rollback restores the previous Worker version and its index. Preserve the separate API and public MCP routes.

## Commerce test scope

The digital purchase endpoints require migration 0008 after 0007 in an isolated D1 database. Checkout defaults to off. Enable only for sandbox exercises with `DIGITAL_SANDBOX_ENABLED`, an approved `DIGITAL_TAX_CODE`, Stripe test credentials and signing secret, and a configured HypRM account service. PayPal additionally requires sandbox credentials and webhook ID. The verified account projection must supply an active session, account reference, display name and verified email. Missing verification blocks purchase and download.

Quotes use server prices and US billing addresses for Stripe Tax calculations. Checkout requires a fresh quote. The account area returns a JSON file bundle only for paid purchases. A refund revokes access and a dispute suspends it. Review abandoned or ambiguous attempts before retrying. Operator-approved custom proposals can specify a deposit and a separately released balance against the original revision. Card Studio retains its proof and price checks.

This branch has no production checkout activation. Real provider sandbox callbacks, tax reconciliation, verified account integration, refund handling and policy approval remain release checks before any live payments.
