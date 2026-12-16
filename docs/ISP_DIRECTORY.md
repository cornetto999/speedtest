# Philippine ISP directory and authorized measurements

## Included catalog

Run `npm ci` and `npm run dev`. `/servers` explores the imported **11 November 2026** snapshot: **251 server IDs, 146 published city labels, and 169 provider names**. The home server dropdown lists ISP destinations and opens the selected comparison at `/compare`. Cloudflare remains the browser speed-test engine. Exploring the bundled catalog and saving browser history do not require credentials.

Discovery uses the [LinuxSpeedtest Philippine directory](https://linuxspeedtest.com/servers/philippines/) and eight linked city tables. This is a third-party reference, not an official Ookla API or live availability guarantee. Raw provider and city spelling is retained, including variants such as “Makati” and “Makati City.” No servers, hosts, logos, coordinates, or availability are invented. All imported endpoints begin unverified with testing disabled.

Geographic enrichment uses the [Philippine Statistics Authority PSGC](https://psa.gov.ph/classification/psgc). Attribution and CC BY 4.0 metadata are in `src/data/psgc-cities.json`. Ambiguous places remain unknown. Independent cities can have no province. Priority sorting highlights the requested Mindanao locations, followed by Visayas and Luzon.

On the home page, choose a city under **Sort ISPs near** or select **Use my location** on HTTPS or localhost. The browser remembers the city or device-mode preference and only resumes device positioning automatically when permission is already granted. Choose **All locations** to clear the preference. Device coordinates never leave the browser in a SignalPulse request.

The menu uses straight-line distances, groups destinations within about 50 km first and keeps the remaining destinations available. Exact label matches still work for places without coordinates. Published server coordinates take precedence over approximate city centers. The centers in `src/data/philippine-city-centers.json` are a selected, renamed subset of [GeoNames](https://www.geonames.org/) via cities.json 1.1.67 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with four additional [PhilAtlas](https://www.philatlas.com/) references listed in the file. The lookup never changes server records, test authorization or agent location.

## Database and administrator setup

1. Follow the root README to configure Supabase email authentication and public environment variables. Apply both SQL migrations in filename order, once each: `202612070001_signalpulse.sql`, then `202612070002_isp_directory.sql` from `supabase/migrations/`.
2. Set server-only `SUPABASE_SERVICE_ROLE_KEY` and comma-separated `DIRECTORY_ADMIN_USER_IDS` containing the administrators' Supabase auth UUIDs. Never prefix secrets with `NEXT_PUBLIC_`.
3. Run `npm run directory:seed` from the project root. It transactionally imports the bundled snapshot. This requires real credentials and the migrations; this repository does not provision a database.
4. Restart the app, sign in as an allowlisted administrator, and open `/servers/admin` to synchronize metadata, toggle maintenance, or run full protocol verification after setting up the agent below.

The migration creates `isp_providers`, `ookla_servers`, `server_availability`, and `server_test_comparisons`, plus sync manifests, metadata history, and durable throttles. Unique server IDs/provider slugs, foreign keys, indexes, and validation constraints protect integrity. Public roles can read catalog metadata and availability, but cannot read internal authorization references or write verification. Comparison rows are private to their owner under RLS. Restricted service-role RPCs perform synchronization and verified measurement writes.

## Refresh and synchronization

```bash
# Fetch the complete source and atomically replace the bundled JSON.
npm run directory:refresh
# Apply that file to Supabase.
npm run directory:seed
```

Commands load `.env.local` when present using Node env-file support; exported variables take precedence. The importer checks all tables, snapshot dates, duplicate ID conflicts, hostnames/ports, and published coverage totals. Each source page has a SHA-256 manifest and retrieval timestamp. Partial, mixed-date, or malformed discovery fails before changing the bundled file or database.

The sync RPC serializes imports, rejects older/future snapshots, records metadata changes, discovers new providers/IDs, and flags missing entries as retired without deleting history. Endpoint/location changes invalidate verification. Returning retired entries require fresh verification. Retiring more than 20% of active entries requires explicit administrator review in the UI or `npm run directory:seed -- --allow-large-retirement`; scheduled refresh never enables this override.

For production, prefer an officially authorized discovery interface under your Ookla agreement. `DIRECTORY_OFFICIAL_FEED_URL` and `DIRECTORY_OFFICIAL_FEED_TOKEN` accept an operator-provided HTTPS adapter for that licensed interface. **The following is an application contract, not a public Ookla API.** Implement your adapter against the interface you are licensed to use:

```json
{
  "snapshot_date": "2026-11-11",
  "complete": true,
  "total": 251,
  "servers": [
    {
      "ookla_server_id": 46776,
      "provider_name": "Converge ICT Solutions Inc.",
      "city": "Agoo",
      "host": "lun-spdtst-srv.convergeict.com",
      "port": 8080,
      "country": "Philippines",
      "province": null,
      "region": null,
      "latitude": null,
      "longitude": null,
      "source_url": "https://linuxspeedtest.com/servers/philippines/"
    }
  ]
}
```

This excerpt shows one real record; a runnable feed must include all `total` unique records. Geography is optional/nullable. Source URLs are public provenance and cannot include credentials, query strings, or fragments. The feed URL has the same restrictions; its token uses the Authorization header. A configured licensed feed failing does not silently downgrade to third-party discovery. With no feed configured, discovery uses the documented third-party source.

## Scheduled job

The administrator endpoint accepts `POST /api/admin/directory` with `{"action":"sync","allow_large_retirement":false}` and `Authorization: Bearer <DIRECTORY_JOB_SECRET>`. Set a random secret of at least 32 characters on the app. A scheduled caller uses the same secret and `DIRECTORY_APP_URL` (HTTPS origin, or HTTP loopback). Run `npm run directory:sync`; redirects are rejected and requests have a timeout. This updates the database, not the bundled repository file or the agent's approved catalog.

The included GitHub Actions workflow runs weekly at Sunday 20:00 UTC / Monday 04:00 Philippine time and supports manual dispatch. It remains inactive until repository variable `DIRECTORY_APP_URL` is configured. Add the matching `DIRECTORY_JOB_SECRET` as an Actions secret. No deployment variables/secrets are created by this source delivery. An external scheduler can run the same command instead. Scheduled refresh never enables speed tests or overrides the large-retirement guard.

## Authorized Ookla CLI agent

Ookla endpoints are not Cloudflare/LibreSpeed browser endpoints. This application never passes their hosts into the Cloudflare engine. The separate controlled agent uses the official CLI after operator authorization. Consult [Ookla CLI](https://www.speedtest.net/apps/cli) and obtain permission for your actual hosted/service deployment; downloading a CLI does not establish permission for a public service. A separately licensed [Ookla SDK](https://www.npmjs.com/package/@ookla/speedtest-js-sdk) adapter is an alternative, not included here.

1. Install the official CLI on a controlled host under your agreement and verify its provenance/version. Run it interactively as the service account to complete required license/privacy acceptance. This source neither installs a binary nor automatically accepts terms.
2. Copy `.env.agent.example` to `.env.agent`. Set an absolute `OOKLA_CLI_PATH`, random `OOKLA_AGENT_TOKEN` of at least 32 characters, accurate `OOKLA_MEASUREMENT_SOURCE`, and internal `OOKLA_AUTHORIZATION_REF` of at least eight characters. Set `OOKLA_LICENSE_CONFIRMED=1` only after obtaining deployment permission. Configure comma-separated `OOKLA_ALLOWED_SERVER_IDS`; `all-catalog` explicitly opts into the approved snapshot.
3. Run `npm run agent:ookla` from the repository root. It binds `127.0.0.1:8787` by default. In production use a supervisor and dedicated unprivileged account. A remote Next.js host needs a TLS reverse proxy and firewall; only HTTPS or HTTP loopback is accepted. Keep the token server-side and never expose unauthenticated agent access.
4. Set `OOKLA_AGENT_URL` and the matching token on the Next.js server. Authorize non-admin users with `OOKLA_TEST_USER_IDS` (comma-separated Supabase UUIDs); administrators are allowed automatically. Restart the app.
5. In `/servers/admin`, verify intended endpoints. **Verification performs a real bandwidth test.** A complete, valid, identity-matched CLI result enables an endpoint for 24 hours. Review/update the approved catalog file and restart the agent after source changes. New/mismatched identities remain rejected until reviewed.
6. Open `/compare` to select verified destinations or automatically choose one. Account requests are limited to one every 30 seconds and 50 per rolling day; deleting results cannot reset this limit. Only one measurement runs per agent at a time.

The agent executes `speedtest --format=json --progress=no --server-id=<approved ID>` without a shell, with a three-minute deadline. It validates complete output, recent timestamps, matching ID/host/port/country, finite metrics, and nonzero transferred bytes. CLI bandwidth in bytes/second becomes decimal Mbps. Raw output, IP addresses, interface details, and share-result URLs are discarded. Partial, stale, and malformed results never enable testing.

Comparison requests have a 300-second limit, including screening and one optional fallback. Each test needs up to 185 seconds, with 15 seconds reserved for saving the result and responding. If the first destination fails after that window closes, the app asks the user to retry instead of starting a second test. Admin verification has a 240-second limit. The CLI runs on the separate controlled Node host.

## Measurement meaning and selection

Results originate from the **agent host's connection**. Deploy it on the user's current connection and authorize that user/operator to measure that connection. A shared remote agent measures the remote host's route, not arbitrary visitors' access links. The UI labels the measurement source. Browser-origin Ookla tests would require a separately licensed browser adapter.

Automatic selection shortlists up to six currently verified endpoints using configured city/region and priority order. It takes three TCP handshake timings per candidate, rejects unreachable candidates, and ranks mean latency plus twice its standard deviation. Nearest city and source ISP do not determine the winner. TCP screening ranks already protocol-verified candidates; it does not certify compatibility or set Online status. Reported metrics come from the full CLI test. Manual selection is supported; optional fallback tries at most one other verified endpoint only after an explicit CLI connection failure.

Online/Offline reflects a full authorized CLI check within the previous hour from its named source. Older checks display Unverified; maintenance/retired flags override availability. Protocol verification expires after 24 hours and renews on successful testing. Confirmed connection failures disable the endpoint; timeouts, licensing issues, busy agents, and invalid output never masquerade as successful tests.

Comparisons show destination ISP, source, download/upload, ping, jitter, and time. The consistency score is a latency-variation heuristic: `round(100 * max(0, 1 - jitter / max(ping, 1)))`, not a longitudinal uptime measurement. Destination performance does not measure competitors' retail subscriber speeds or customer service.

## Persistence and validation

The existing versioned localStorage store retains the latest 100 comparisons alongside browser speed/stability history. Older stores remain readable. Local-saving preferences apply; quota/corruption errors preserve previous contents. “Delete local” and Settings' clear action affect the browser copy only. Cloud comparisons save privately only when the signed-in account enables `save_history`. Owners can delete cloud copies through authenticated `DELETE /api/isp-tests?id=<uuid>` or their Supabase client under RLS. Public availability contains no user identifiers. Operators choose retention for availability and sync history; retain request throttles at least 24 hours.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Tests use fixtures and embedded PostgreSQL to check RLS, imports, retirement/history, verification invalidation, privacy, throttles, catalog counts, parser errors, geographic uncertainty, ranking, result validation, and local storage. They do not prove connectivity from a deployed licensed agent. Complete a real authorized test from the intended connection after infrastructure setup.
