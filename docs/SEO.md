# SignalPulse SEO implementation report

**16 December 2026** · [Production homepage](https://speedtest-nine-puce.vercel.app/) · [Sitemap](https://speedtest-nine-puce.vercel.app/sitemap.xml) · [Crawler rules](https://speedtest-nine-puce.vercel.app/robots.txt) · [Social preview](https://speedtest-nine-puce.vercel.app/share.png)

The homepage title is **SignalPulse – Free Internet Speed Test**. Ten public URLs have individual titles, descriptions, canonical links, Open Graph and X cards. Each has one main heading and readable content in the HTML response. The six guides link to one another and are linked from the homepage. They run tests only when a visitor starts one.

## What visitors can do

| Page                                                                                  | Purpose                                                                                                                      |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [Download and upload](https://speedtest-nine-puce.vercel.app/speedtest)               | Run a complete test, repeat a baseline and estimate file transfer time from Mbps.                                            |
| [WiFi](https://speedtest-nine-puce.vercel.app/wifi-speed-test)                        | Compare rooms and distinguish wireless coverage issues from a slow connection.                                               |
| [Philippines](https://speedtest-nine-puce.vercel.app/internet-speed-test-philippines) | Compare quiet and busy periods, interpret geographic distance and find local ISP destinations.                               |
| [Ping](https://speedtest-nine-puce.vercel.app/ping-test)                              | Run 15 seconds of HTTP probes and see average latency, jitter, highest latency and responses. This quick check is temporary. |
| [Globe](https://speedtest-nine-puce.vercel.app/globe-speed-test)                      | Compare fiber, home WiFi and wired results and collect details for support.                                                  |
| [Smart](https://speedtest-nine-puce.vercel.app/smart-speed-test)                      | Compare mobile data directly on a phone and through its hotspot, with data allowance guidance.                               |

The five full tests use the same engine, controls and save preferences as the homepage. The provider guides measure the visitor’s actual connection to the displayed test server. They do not select a Globe or Smart server or claim affiliation. The [methodology](https://speedtest-nine-puce.vercel.app/methodology), [server directory](https://speedtest-nine-puce.vercel.app/servers) and [stability monitor](https://speedtest-nine-puce.vercel.app/stability) complete the public set.

## Submit to Google Search Console

1. Open [Google Search Console](https://search.google.com/search-console) with the Google account that should own the property. Choose **Add property → URL prefix** and enter `https://speedtest-nine-puce.vercel.app/`. Use the public hostname, including HTTPS and the final slash. If the property is already verified, skip to step 4.
2. Select [HTML tag verification](https://support.google.com/webmasters/answer/9008080?hl=en). Copy only the value inside the tag’s `content` attribute. In the Vercel **speedtest** project, go to **Settings → Environment Variables**. Set `GOOGLE_SITE_VERIFICATION` for **Production** to that value. No password or Google API secret is needed.
3. Redeploy production. View the homepage source and find the matching `google-site-verification` meta tag. Click **Verify** in Search Console. Keep the variable configured for future ownership checks.
4. Open **Indexing → Sitemaps**, enter `sitemap.xml` after the property prefix and choose **Submit**. Confirm the [submitted sitemap](https://speedtest-nine-puce.vercel.app/sitemap.xml) can be read. Check [Google’s sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) for processing errors.
5. In **URL inspection**, paste the full homepage URL, choose **Test live URL**, review crawl access and select **Request indexing**. Repeat for priority guides. Check the Pages report and Google-selected canonical after crawling. [Google controls crawling and indexing](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl), and submission gives no guarantee of rankings or inclusion.
6. Test the [WiFi guide](https://speedtest-nine-puce.vercel.app/wifi-speed-test) with the [Rich Results Test](https://search.google.com/test/rich-results). Check the two visible [breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) items. Use the [Schema.org validator](https://validator.schema.org/) for general WebPage and [WebSite](https://developers.google.com/search/docs/appearance/site-names) markup. Generic page markup need not produce an eligible Google rich result. Network quality scores are measurements, so they are never presented as customer ratings or reviews.

If you move to a custom domain, point the domain at this project, set `SITE_URL` to its HTTPS origin, redeploy, redirect old URLs to their corresponding new paths and verify the new property. Domain properties use DNS verification. The current production address is the default. Vercel previews use production canonicals and request no indexing.

## Optional Google Analytics 4

Analytics stays off until a valid measurement ID is configured and the visitor opts in. Search Console works independently.

1. In [Google Analytics](https://analytics.google.com/), create or choose a GA4 property and a web data stream for the production URL. Copy its `G-` measurement ID.
2. Disable **Enhanced measurement** for this stream before enabling the integration. In particular, disable page changes based on browser history. The app sends page views explicitly. [Google explains why this prevents duplicate views](https://developers.google.com/analytics/devguides/collection/ga4/views). Avoid installing a second tag for this stream.
3. Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` in Vercel for **Production** and redeploy. Each browser can opt in or out under **Settings → Website analytics**. The Google script loads lazily on the canonical production origin after opt-in.
4. With consent, navigate normally between public pages and check **Realtime**. Verify one page view per route change and no page view on the history, settings or profile screens. The app sends the public page title and clean URL, clears the referrer and disables advertising features. It excludes query strings, result data, account identifiers and coordinates from page-view parameters. Google may use analytics cookies and standard browser and device information. Review your privacy notice before activation.

## Crawl policy and performance

- Only explicitly listed pages opt into indexing. Account, results, history, administration, comparison selections, personal dashboards and currently sparse community views inherit `noindex, nofollow`. HTML routes remain accessible to crawlers so they can [read noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing). Robots rules exclude API routes and the authentication callback. Supabase access controls remain responsible for privacy.
- Public guides are generated at build time. Anonymous requests without cookies retain Next.js caching. Cookie-bearing sessions retain Supabase refresh and private cache controls. The directory reads current data on request. Only non-public areas with slower data requests use the shared loading skeleton.
- The app preloads the primary self-hosted Latin font, defers the secondary font and uses sized, lazy-loaded logos. The social image is a static 1200 × 630 PNG. The guides skip the full directory and outage feed, and guide navigation avoids speculative downloads. Check [PageSpeed Insights](https://pagespeed.web.dev/) and Search Console’s Core Web Vitals after release for actual performance data.

## Verification

Local checks passed for lint, TypeScript, the production build and 87 tests. The read-only HTML check covered ten public URLs, eleven excluded views, missing-page status, structured data, robots rules, the sitemap and image dimensions. Browser checks included mobile and desktop layouts, navigation, cancellation and a completed 15-response ping test.

Two full browser transfers reached the existing 15-second Cloudflare request timeout during a 10 MB download. The error and retry controls appeared. Neither attempt produced a saved result. Automated tests verified completed-result rendering and incomplete-result rejection. The measurement engine, database schema and saving logic were unchanged. No Google account verification, analytics traffic, ranking or indexing outcome is claimed.

To reproduce the checks, run these commands from the repository root. The HTTP check reads server responses without executing analytics or starting measurements.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run start -- --port 3127 --hostname 127.0.0.1
```

Use a second terminal for the local and deployed checks.

```sh
node --import tsx scripts/check-seo.ts http://127.0.0.1:3127
node --import tsx scripts/check-seo.ts https://speedtest-nine-puce.vercel.app
```

## Complete file inventory

| Change   | Repository paths                                                                                                                              | Purpose                                                              |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Added    | `src/lib/seo.ts`, `src/lib/test-guides.ts`                                                                                                    | Public URLs, metadata, environment checks and distinct guide content |
| Added    | `src/app/[guide]/page.tsx`, `src/app/stability/layout.tsx`                                                                                    | Six static routes with per-page metadata and stability metadata      |
| Added    | `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/share.png/route.tsx`                                                                      | Search discovery and the sharing image                               |
| Added    | `src/components/seo/structured-data.tsx`, `src/components/seo/guide-links.tsx`, `src/components/seo/guides.module.css`                        | JSON-LD, crawlable links and responsive design                       |
| Added    | `src/components/seo/analytics.tsx`                                                                                                            | Browser preference and optional GA4 tag                              |
| Added    | `src/components/speed-test/speed-test-panel.tsx`, `src/components/speed-test/guide-speed-test.tsx`, `src/components/speed-test/ping-test.tsx` | Shared dashboard controls, guide results and short latency test      |
| Moved    | `src/app/loading.tsx` → `src/components/ui/page-loading.tsx`                                                                                  | Keep public content visible in the initial HTML                      |
| Added    | `src/app/compare/loading.tsx`, `src/app/history/loading.tsx`, `src/app/profile/loading.tsx`                                                   | Scope loading indicators to the relevant routes                      |
| Modified | `.env.example`, `src/app/layout.tsx`, `src/app/settings/page.tsx`, `src/proxy.ts`                                                             | Configuration, fonts, verification, privacy controls and caching     |
| Modified | `src/app/page.tsx`, `src/app/globals.css`, `src/components/layout/app-shell.tsx`                                                              | Homepage, navigation, mobile spacing and heading structure           |
| Modified | `src/app/methodology/page.tsx`, `src/app/servers/page.tsx`, `src/app/stability/page.tsx`, `src/components/directory/server-explorer.tsx`      | Existing public pages and descriptive headings                       |
| Modified | `src/components/speed-test/test-home.tsx`, `src/components/speed-test/top-outages.tsx`                                                        | Reuse test controls and optimize logos                               |
| Added    | `tests/seo.test.tsx`, `scripts/check-seo.ts`, `docs/SEO.md`                                                                                   | Regression tests, deployed HTML checks and this report               |
| Modified | `tests/test-home.test.tsx`                                                                                                                    | Guide result and cancellation coverage                               |
