# SignalPulse

A working Next.js internet performance dashboard with real Cloudflare bandwidth measurements, stability monitoring, transparent network intelligence, Supabase magic-link authentication, private history, and opt-in community aggregates.

The Philippine ISP explorer includes the complete imported November 11, 2026 snapshot of 251 server IDs, 146 published city labels, and 169 providers. Choose ISP destinations from the home dropdown or browse by provider/location/status. See [ISP directory setup](docs/ISP_DIRECTORY.md) for migrations, imports, scheduled refresh, administration, and the separate licensed Ookla CLI agent. Imported endpoints begin unverified; live Ookla testing requires the documented infrastructure and authorization.

## Run locally

Use Node.js 22.22.1 or newer (Node 22 LTS recommended).

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Speed tests, network information, intelligence, and the stability monitor work without a Supabase account. Until Supabase is configured, account features show a setup message; they never substitute demo data. Completed tests are saved to browser local storage by default, without signing in. History, reports, dashboard trends, comparisons, CSV export, and deletion work locally across reloads.

## Browser-local history

Completed speed tests and stability reports are saved under `signalpulse-history-v1` in `localStorage`. No sign-in or database setup is required. Records survive reloads and browser restarts on the **same browser profile and origin** (scheme, hostname, and port); `localhost` and `127.0.0.1` have separate stores. Clearing site data or closing a private browsing session can remove history. Anyone using that browser profile can access the records.

Settings provides a local-saving toggle and a confirmed clear-history action. The store retains the latest 500 speed tests, 50 stability sessions, and 100 ISP destination comparisons to bound storage usage. Individual deletion, filtering, comparison, CSV export, and detailed reports operate on local data. Storage errors are shown honestly; corrupt data is left untouched until an explicit reset, and quota failures do not overwrite the old data. Other open tabs update on storage changes. Only completed tests are saved.

Signed-in cloud saving remains governed by the existing account setting and is separate from local history. Deleting a local copy does not delete the cloud copy, and vice versa. Existing cloud tests are not automatically copied into local storage. Tests from the earlier memory-only version cannot be restored after they were discarded by a reload.

## Connect Supabase

1. Create a Supabase project. In **Project settings → API**, copy the project URL and **publishable** key into `.env.local`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

2. Apply `supabase/migrations/202612070001_signalpulse.sql` through the Supabase SQL Editor, or use the Supabase CLI:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   The migration creates all application tables, indexes, constraints, profile/settings bootstrap triggers, RLS, private write RPCs, and the Cloudflare edge configuration. It also initializes profiles for existing auth users. Apply it once to a fresh project; do not repeatedly paste it into an initialized database.

3. In **Authentication → URL Configuration**, set Site URL to your application origin. Add `http://localhost:3000/auth/callback` to the redirect allowlist (and `http://127.0.0.1:3000/auth/callback` if using that origin). Add the production callback when deployed. Do not allow arbitrary wildcard domains in production.
4. Enable the Email provider. This app uses `signInWithOtp`, secure PKCE cookies, and `exchangeCodeForSession`. Keep the magic-link template's `{{ .ConfirmationURL }}` link. Open the email link in the **same browser and origin** used to request it. A new user is created automatically. Password authentication is not offered, so no password-recovery UI is needed.
5. Configure custom SMTP and appropriate Supabase auth rate limits for production. Built-in test email delivery has restrictions; consult your Supabase project's current email limits.
6. Restart `npm run dev`. Sign in, run a test, and open Test History. Settings lets you disable future history saving and optionally enable community contribution.

Browser speed tests and personal history do not require a service-role credential. Optional directory administration and authorized agent measurements require a server-only service-role key; see the directory setup guide. Never put secrets in a `NEXT_PUBLIC_` variable.

## Included application

- `/` includes the live speedometer, download, upload, ping, jitter, loaded latency, cancel and retest, charts, health score, nearby ISP sorting and locally saved recent results. Completed tests show browsing, gaming, streaming and voice-call quality with scores out of 100.
- `/dashboard`: browser-local trend dashboard with selectable bandwidth, latency/jitter, and health charts.
- `/stability`: independent 1-, 3-, or 5-minute HTTP timing monitor, min/max/average, jitter, failed requests, interruption episodes, consistency score, and private persistence.
- `/history`: paginated browser-local history; UTC date and rating filters; two-result comparison (including across pages); confirmed deletion; all matching local results exported to CSV. Signed-in cloud history remains available at `/history/cloud`.
- `/history/[id]`: locally saved detailed report with diagnostics.
- `/intelligence`: measured activity readiness, explanations, and troubleshooting rules.
- `/servers`: Philippine ISP explorer with source-tracked metadata, filters, status, and comparison selection; separate browser-compatible endpoint tab.
- `/compare`: destination ISP comparisons from an authorized measurement agent, with local history and CSV export.
- `/servers/admin`: protected catalog synchronization, maintenance, and full protocol verification. Cloudflare's individual anycast locations cannot be chosen.
- `/isp-statistics`, `/leaderboard`: real consent-based weekly group aggregates and rankings, with region/city/provider/connection/week filters and trends.
- `/auth`, `/profile`, `/settings`: passwordless account lifecycle, profile editor, appearance, server preference, private history and contribution controls.
- `/methodology`: user-facing measurement, scoring, consistency, and privacy explanations.

## Measurement methodology

The lazily imported `@cloudflare/speedtest` 1.17 engine uses its actual supported `play`, `pause`, `onPhaseChange`, `onResultsChange`, `onFinish`, and `onError` APIs. Typed result methods supply bandwidth and latency. The provider abstraction is in `src/lib/speed-test/provider.ts`.

Each test runs 20 idle latency samples, then sequential 100 KB, 1 MB, 10 MB, and 25 MB download/upload rounds. It stops ramping a direction once the engine reaches its duration threshold. Payloads total at most about 169 MB, plus headers and latency overhead. Each request has a 15-second timeout; the entire engine has a two-minute limit. Partial/error results are never saved as successful tests. Cancellation detaches callbacks and pauses the engine; the provider is released on unmount. A shared lock prevents overlapping speed and stability tests. Hiding the tab stops a measurement to avoid timer throttling.

- **Bandwidth:** engine 90th percentile, bps ÷ 1,000,000 = decimal Mbps. This bounded, sequential profile can underestimate very high-speed/high-RTT links; it is not certification of the ISP line rate.
- **Ping:** arithmetic mean of the engine's unloaded HTTP latency samples.
- **Jitter:** mean absolute difference between successive idle samples.
- **Loaded latency:** larger of the engine's two loaded-latency medians, when returned.
- **Packet loss:** always null/unavailable. The app has no configured TURN test. HTTP failures are never presented as packet loss.
- **Stability:** uncached zero-byte HTTP response timing every second with a four-second timeout. This includes browser/network/server overhead and is distinct from the engine latency measurement and ICMP. Consecutive failed/offline probes form an interruption episode. Jitter does not bridge failed samples. The consistency score is successful-request fraction × jitter-tier score; fewer than two successful samples gives zero.

Cloudflare requests go directly from the browser to `speed.cloudflare.com`, not through Vercel functions. Cloudflare naturally receives the connection's public IP as part of normal network traffic. Optional engine result and per-measurement logging are explicitly disabled. No telemetry SDK is installed.

The engine relies on browser Resource Timing, so moving it to a worker is inappropriate. Heavy transfer work uses asynchronous browser networking; charts and the engine are lazy loaded. A native adapter interface in `src/types/network.ts` reserves a clean path for future Android RSSI/radio data; no native signal data is currently claimed.

## Transparent scoring

`src/lib/scoring/index.ts` is the canonical TypeScript logic. PostgreSQL recomputes persisted scores inside the write RPC, and tests verify SQL/TypeScript parity. Client-supplied scores are ignored.

| Metric                                       | Thresholds          | Health weight |
| -------------------------------------------- | ------------------- | ------------- |
| Download (higher is better)                  | 5, 15, 25, 100 Mbps | 20            |
| Upload (higher is better)                    | 1, 3, 10, 25 Mbps   | 15            |
| Idle latency (lower is better)               | 20, 50, 100, 200 ms | 25            |
| Jitter (lower is better)                     | 5, 15, 30, 60 ms    | 20            |
| Loaded latency increase                      | 10, 30, 75, 150 ms  | 10            |
| Packet loss, future configured provider only | 0, 0.5, 1, 3%       | 10            |

Higher-is-better tiers score 15/40/65/85/100 with lower-inclusive boundaries. Lower-is-better tiers score 100/85/65/40/15 with upper-inclusive boundaries. Missing metrics are omitted and weights renormalized; unknown loss is never zero loss. Fewer than 10 idle samples caps all scores at 75. Excellent ≥85, Good ≥65, Fair ≥40, otherwise Poor. Scores are product heuristics, not guarantees. The methodology page documents each readiness weight. Stability is only inferred from jitter in snapshot scores; the independent monitor is needed for longitudinal evidence.

Voice-call quality is derived from the saved measurements when displayed, including for older history. It uses the documented latency and jitter tiers, available load and loss metrics, and the slower transfer direction. The methodology page lists the weights and bandwidth cap.

## Top outages

The home panel covers the last 24 hours. The server fetches public data without sending user measurements or location. The panel refreshes every five minutes while visible and pauses during a speed test. A failed source is marked unavailable.

- Philippine provider signals come from [Georgia Tech IODA](https://api.ioda.inetintel.cc.gatech.edu/v2/). The panel matches 11 operator names in the Philippine network summary, combines overall scores per operator, and lists up to three with the highest scores. These observations may reflect a partial or past disruption. They cannot establish that an ISP is currently down for all customers.
- Global app incidents come from the official status pages for Discord, GitHub, OpenAI, Zoom, Reddit, Dropbox and Cloudflare. Up to three services appear, ranked by open status, impact and start time. Incidents resolved within the window are labeled. [Logo sources](docs/OUTAGE_ICONS.md) are recorded separately.

## Security and community design

- RLS restricts private profile, settings, speed, and stability reads to the owner. Owners can delete their results. Result rows are intentionally **immutable**: corrections mean deleting and re-running, not editing measured history.
- No browser INSERT/UPDATE grants on result tables. Authenticated, narrowly scoped security-definer RPCs derive `user_id` from `auth.uid()`, constrain payloads, validate configured servers, recompute scores, and use a transaction advisory lock per user.
- A private `submission_events` table enforces one save per 30 seconds and 100 per rolling day across measurement types. Deleting history does not bypass the rate limit. The throttle table contains only user ID and server timestamp. Operators can delete entries older than 48 hours in a scheduled SQL maintenance job.
- Direct user updates to identity/ownership columns and server configuration are denied. Functions use an empty `search_path`, explicit schema names, and restricted EXECUTE grants.
- Client requests are validated with Zod; database constraints and RPC validation remain authoritative if callers bypass the app API. Mutation route handlers enforce same-origin requests. React escapes user labels and CSV cells neutralize spreadsheet formulas.
- Community consent defaults off. Saved results snapshot consent and user-entered broad provider/region/city/connection labels. Public RPC output has no user IDs or private rows. It returns fixed **completed UTC weeks**, bounded to the last 90 days and 1,000 groups, each with at least **10 tests and 5 distinct currently consenting participants**.
- The leaderboard ranks aggregate connection groups, not private users. All browser submissions are marked **unverified**. Validation and rate limits prevent obvious abuse; they do not certify client measurements or prevent account farming. Verified results require separate trusted measurement infrastructure.
- Turning sharing off excludes prior contributions from future aggregates. Public responses may remain cached for up to 15 minutes. Aggregate statistics reduce exposure but do not provide a formal differential-privacy guarantee.
- Device coordinates stay in browser memory for optional nearby sorting. Only a chosen city or device-mode preference is stored locally. Private IP, physical Wi-Fi signal and cellular radio strength are not collected. Browser effective type/downlink/RTT are shown as estimates with unsupported states.

## Add a testing region

An administrator may insert an active server row with a real HTTPS origin into `test_servers`. It must implement Cloudflare-compatible `/__down?bytes=N` and `/__up` endpoints, permissive CORS for your app origin, `Timing-Allow-Origin`, correct payload/transfer sizes, cache prevention, and accurate optional `Server-Timing`. Use dedicated high-throughput infrastructure. Do not point this at an ordinary web page or a Vercel route handler. The origin constraint disallows paths; this version uses the standard endpoint paths.

Packet loss needs a separate TURN credential service and additional provider/UI/database validation work. Do not just replace null with a guessed value.

## Validate

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

Tests use Vitest and an actual embedded PostgreSQL runtime (PGlite) to apply the migration and exercise authenticated/anonymous roles. Coverage includes scoring parity, null metrics, jitter, CSV safety, input validation, the measurement lock, profile bootstrap, cross-user isolation, insert/owner/server denial, idempotency, durable throttles, stability derivation, group thresholds, and consent withdrawal. These tests do not use production credentials.

Manual release checks:

1. Run a real test, cancel one, and retry. Compare real metrics, current phase, chart, and error handling. Confirm no requests hit app APIs for bandwidth payloads.
2. Run a one-minute stability session, then verify cancellation and hidden-tab behavior. Check the mobile menu, theme switching, keyboard navigation, and reduced-motion preference.
3. With a configured Supabase project, sign in through email, save a test, compare two results, export, and delete one. Sign out and confirm private routes/API are inaccessible. Sign in as another user and verify isolation.
4. Enable community contribution with self-reported labels. Public statistics remain empty until a completed-week bucket passes the aggregation threshold. Do not seed fake community data into a real deployment.

## Deploy on Vercel

1. Push this directory to a Git repository, then import it as a Next.js project in Vercel. Use Node.js 22.x, `npm ci`, and `npm run build`; output settings are automatic.
2. Set both `NEXT_PUBLIC_SUPABASE_*` variables for each intended Vercel environment **before building**. Public variables are compiled into the client bundle; changing them requires redeployment. Use separate Supabase projects for isolated staging/production where appropriate.
3. Apply the migration to that environment's Supabase project. Configure SMTP and auth redirect URLs with the exact production hostname and `/auth/callback`.
4. Deploy and run the manual checks above. Supabase and Vercel credentials/accounts are external requirements; this source delivery does not create or publish those services.
5. Set edge-level request controls in Vercel for abusive traffic, monitor Supabase auth/RPC usage, and schedule cleanup of old `submission_events`. App writes are already database-rate-limited; public aggregate responses are cached. No in-process limiter is used.

## Project layout

```text
src/app/                  App Router pages and trusted API routes
src/components/           Shared shell, controls, reports, lazy charts
src/hooks/                Speed, browser-network, and stability lifecycles
src/lib/speed-test/        Provider contract and Cloudflare adapter
src/lib/scoring/           Transparent scoring and stability statistics
src/lib/diagnostics/       Rule-based recommendations
src/lib/supabase/          Browser/SSR clients and environment detection
src/types/                Strict domain and database types
supabase/migrations/      Schema, RLS, RPCs, and community aggregation
tests/                    Logic and PostgreSQL security tests
```

Dependencies are pinned by `package-lock.json`. ESLint 9 is retained for compatibility with the current Next ESLint plugins' peer ranges; runtime packages use compatible stable releases. The Button uses the shadcn/ui Radix Slot/CVA pattern, is owned in source, and is configured through `components.json` for adding further shadcn components.

Official integration references: [Cloudflare Speedtest](https://github.com/cloudflare/speedtest), [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [Supabase magic links](https://supabase.com/docs/guides/auth/auth-email-passwordless), [Next.js App Router](https://nextjs.org/docs/app), [shadcn/ui](https://ui.shadcn.com/docs/installation/next), [Recharts](https://recharts.github.io/en-US/api/LineChart/), [Motion accessibility](https://motion.dev/docs/react-motion-config).
