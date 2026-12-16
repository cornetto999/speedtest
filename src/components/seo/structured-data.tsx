import { absolute, publicPages, type PublicPath } from "@/lib/seo";

export function StructuredData({
  path,
  breadcrumb,
}: {
  path: PublicPath;
  breadcrumb?: string;
}) {
  const page = publicPages.find((p) => p.path === path)!;
  const url = absolute(path);
  const home = absolute("/");
  const site = { "@id": absolute("/#website") };
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      ...(path === "/"
        ? [
            {
              "@type": "WebSite",
              ...site,
              name: "SignalPulse",
              url: home,
              inLanguage: "en",
            },
          ]
        : []),
      {
        "@type": "WebPage",
        "@id": url + "#page",
        name: page.title,
        url,
        description: page.description,
        inLanguage: "en",
        isPartOf: site,
        ...(breadcrumb
          ? {
              breadcrumb: {
                "@type": "BreadcrumbList",
                itemListElement: [
                  {
                    "@type": "ListItem",
                    position: 1,
                    name: "SignalPulse",
                    item: home,
                  },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: breadcrumb,
                    item: url,
                  },
                ],
              },
            }
          : {}),
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
