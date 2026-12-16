import { load } from "cheerio";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import TestGuide, {
  generateMetadata,
  generateStaticParams,
} from "@/app/[guide]/page";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { GuideLinks } from "@/components/seo/guide-links";
import { StructuredData } from "@/components/seo/structured-data";
import { Analytics } from "@/components/seo/analytics";
import { absolute, pageMetadata, publicPages, siteOrigin } from "@/lib/seo";
import { guides } from "@/lib/test-guides";
import { CLOUDFLARE_SERVER } from "@/lib/speed-test/servers";

vi.mock("@/components/providers", () => ({
  useApp: () => ({
    test: { phase: "idle", running: false, metrics: {}, result: null },
    server: CLOUDFLARE_SERVER,
    servers: [CLOUDFLARE_SERVER],
  }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  notFound: () => {
    throw new Error("missing guide");
  },
}));

describe("public search pages", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("includes only canonical public URLs and publishes their sitemap", () => {
    const paths = [
      "/",
      "/speedtest",
      "/wifi-speed-test",
      "/internet-speed-test-philippines",
      "/ping-test",
      "/globe-speed-test",
      "/smart-speed-test",
      "/methodology",
      "/servers",
      "/stability",
    ];
    expect(
      sitemap()
        .map(({ url }) => url)
        .sort(),
    ).toEqual(paths.map(absolute).sort());
    expect(robots().sitemap).toBe(absolute("/sitemap.xml"));
    expect(robots().rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/callback"],
    });
    expect(pageMetadata("/").title).toEqual({
      absolute: "SignalPulse – Free Internet Speed Test",
    });
    expect(new Set(publicPages.map((p) => p.title)).size).toBe(paths.length);
    expect(new Set(publicPages.map((p) => p.description)).size).toBe(
      paths.length,
    );
  });

  it("uses a configured secure origin and rejects paths and credentials", () => {
    expect(siteOrigin("https://example.org/")).toBe("https://example.org");
    for (const invalid of [
      "http://example.org",
      "https://x@example.org",
      "https://example.org/path",
      "https://example.org/?x=1",
      "https://example.org/#section",
    ]) {
      expect(() => siteOrigin(invalid)).toThrow();
    }
  });

  it("publishes distinct static guides, discoverable without JavaScript", () => {
    const $ = load(renderToStaticMarkup(<GuideLinks />));
    expect(generateStaticParams()).toEqual(
      guides.map((g) => ({ guide: g.slug })),
    );
    expect(
      $("a")
        .map((_, el) => $(el).attr("href"))
        .get(),
    ).toEqual(guides.map((g) => "/" + g.slug));
    for (const field of ["intro", "task", "answer", "detail"] as const) {
      expect(new Set(guides.map((g) => g[field])).size).toBe(6);
    }
  });

  it.each(guides)(
    "renders $slug with a test, a single h1 and matching search and social URLs",
    async (guide) => {
      const props = { params: Promise.resolve({ guide: guide.slug }) };
      const meta = await generateMetadata(props);
      const url = absolute("/" + guide.slug);
      expect(meta.alternates?.canonical).toBe(url);
      expect(meta.openGraph).toMatchObject({
        url,
        description: guide.description,
        images: [{ url: absolute("/share.png") }],
      });
      expect(meta.twitter).toMatchObject({
        card: "summary_large_image",
        description: guide.description,
      });
      const $ = load(renderToStaticMarkup(await TestGuide(props)));
      expect($("h1")).toHaveLength(1);
      expect($("h1").text()).toBe(guide.name);
      expect($("button").text()).toContain(
        guide.slug === "ping-test" ? "Start ping test" : "Start speed test",
      );
      expect($("body").text()).toContain(guide.answer);
      const page = JSON.parse($('script[type="application/ld+json"]').text())[
        "@graph"
      ][0];
      expect(page.url).toBe(url);
      expect(
        page.breadcrumb.itemListElement.map(
          (row: { item: string }) => row.item,
        ),
      ).toEqual([absolute("/"), url]);
    },
  );

  it("rejects unknown and inherited property names instead of duplicating a page", async () => {
    for (const guide of ["unknown", "constructor", "__proto__"]) {
      await expect(
        generateMetadata({ params: Promise.resolve({ guide }) }),
      ).rejects.toThrow("missing guide");
    }
  });

  it("encodes JSON-LD safely and identifies the site without fabricated reviews", () => {
    const html = renderToStaticMarkup(
      <StructuredData path="/" breadcrumb="</script><script>" />,
    );
    const $ = load(html);
    expect($("script")).toHaveLength(1);
    const data = JSON.parse($("script").text());
    expect(data["@graph"][0]).toMatchObject({
      "@type": "WebSite",
      name: "SignalPulse",
      url: absolute("/"),
    });
    expect(html).not.toMatch(/aggregateRating|reviewCount/);
  });

  it("disables indexing and analytics on preview deployments", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-EXAMPLE123");
    const preview = await import("@/lib/seo");
    expect(preview.pageMetadata("/").robots).toMatchObject({ index: false });
    expect(preview.analyticsId).toBeNull();
  });

  it("does not contact Google when rendering before consent", () => {
    expect(
      renderToStaticMarkup(
        <Analytics
          id="G-EXAMPLE123"
          origin="https://example.org"
          titles={{ "/": "Home" }}
        />,
      ),
    ).toBe("");
  });
});
