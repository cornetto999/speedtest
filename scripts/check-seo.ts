/** Read-only checks against a running production build. No tag or test engine is executed. */
import assert from "node:assert/strict";
import { load } from "cheerio";
import { absolute, origin, publicPages } from "../src/lib/seo";
import { guides } from "../src/lib/test-guides";

const target = new URL(process.argv[2] ?? origin).origin;

async function read(path: string, status = 200) {
  const response = await fetch(new URL(path, target), {
    redirect: "manual",
    signal: AbortSignal.timeout(25000),
  });
  assert.equal(response.status, status, path);
  return response;
}

async function verify() {
  const robots = await (await read("/robots.txt")).text();
  assert.ok(robots.includes("Sitemap: " + absolute("/sitemap.xml")));
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/m);
  const xml = load(await (await read("/sitemap.xml")).text(), { xml: true });
  const urls = xml("urlset > url > loc")
    .map((_, node) => xml(node).text())
    .get();
  assert.deepEqual(
    urls.sort(),
    publicPages.map(({ path }) => absolute(path)).sort(),
  );

  for (const { path, title, description } of publicPages) {
    const res = await read(path);
    assert.doesNotMatch(
      res.headers.get("x-robots-tag") ?? "",
      /noindex/i,
      path,
    );
    const $ = load(await res.text());
    const meta = (key: string) =>
      $(`meta[name="${key}"],meta[property="${key}"]`).attr("content");
    assert.equal($("head title").text(), title, path);
    assert.equal(meta("description"), description, path);
    assert.equal($("main h1").length, 1, path);
    assert.equal($('link[rel="canonical"]').length, 1, path);
    assert.equal(
      new URL($('link[rel="canonical"]').attr("href")!).href,
      absolute(path),
      path,
    );
    assert.match(meta("robots") ?? "", /^index, follow/, path);
    assert.equal(meta("og:title"), title, path);
    assert.equal(meta("twitter:title"), title, path);
    assert.equal(new URL(meta("og:url")!).href, absolute(path), path);
    assert.equal(meta("twitter:card"), "summary_large_image", path);
    assert.equal(meta("og:image"), absolute("/share.png"), path);
    assert.equal(meta("twitter:image"), meta("og:image"), path);
    const data = JSON.parse($('script[type="application/ld+json"]').text());
    const page = data["@graph"].find(
      (entry: Record<string, string>) => entry["@type"] === "WebPage",
    );
    assert.equal(page.url, absolute(path), path);
    if (path === "/") {
      for (const { slug } of guides)
        assert.ok($(`main a[href="/${slug}"]`).length, slug);
      assert.equal(data["@graph"][0]["@type"], "WebSite");
    } else if (guides.some(({ slug }) => path === "/" + slug)) {
      assert.equal(
        page.breadcrumb.itemListElement[1].item,
        absolute(path),
        path,
      );
      assert.ok(
        $("main button")
          .text()
          .includes(
            path === "/ping-test" ? "Start ping test" : "Start speed test",
          ),
        path,
      );
    }
    console.log("OK", path);
  }
  const image = await read("/share.png");
  assert.match(image.headers.get("content-type") ?? "", /^image\/png/);
  const png = Buffer.from(await image.arrayBuffer());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  for (const path of [
    "/auth",
    "/dashboard",
    "/history",
    "/history/cloud",
    "/profile",
    "/settings",
    "/intelligence",
    "/servers/admin",
    "/compare",
    "/isp-statistics",
    "/leaderboard",
  ]) {
    const $ = load(await (await read(path)).text());
    assert.match(
      $('meta[name="robots"]').attr("content") ?? "",
      /noindex/,
      path,
    );
    assert.equal($('link[rel="canonical"]').length, 0, path);
  }
  await read("/missing-signalpulse-guide", 404);
  console.log(
    "Passed robots, sitemap, public HTML, sharing image, non-indexed routes and missing page checks for",
    target,
  );
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
