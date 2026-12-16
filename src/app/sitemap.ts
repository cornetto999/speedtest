import type { MetadataRoute } from "next";
import { absolute, publicPages } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map(({ path }) => ({ url: absolute(path) }));
}
