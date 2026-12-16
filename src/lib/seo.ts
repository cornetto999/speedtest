import type { Metadata } from "next";
import { guides } from "./test-guides";

export function siteOrigin(value?: string) {
  const url = new URL(
    value?.trim() || "https://speedtest-nine-puce.vercel.app",
  );
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "SITE_URL must be an HTTPS origin without a path, credentials, query or fragment.",
    );
  }
  return url.origin;
}

export const origin = siteOrigin(process.env.SITE_URL);
export const absolute = (path: string) => new URL(path, origin).href;
export const preview =
  process.env.VERCEL_ENV === "preview" ||
  process.env.VERCEL_ENV === "development";
const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
export const analyticsId =
  !preview && measurementId && /^G-[A-Z0-9]+$/.test(measurementId)
    ? measurementId
    : null;

export const publicPages = [
  {
    path: "/",
    title: "SignalPulse – Free Internet Speed Test",
    description:
      "Test your internet speed for free. Measure download speed, upload speed, ping and jitter, then check network performance for browsing, gaming, streaming and calls.",
  },
  ...guides.map(({ slug, title, description }) => ({
    path: `/${slug}` as const,
    title: `${title} | SignalPulse`,
    description,
  })),
  {
    path: "/methodology",
    title: "How We Measure Speed and Network Quality | SignalPulse",
    description:
      "Learn how SignalPulse measures bandwidth, ping and jitter, calculates activity scores, handles missing samples and protects your test history.",
  },
  {
    path: "/servers",
    title: "Philippine ISP Server Directory | SignalPulse",
    description:
      "Explore Philippine internet providers and test destinations by region, province and city. Check verification status and see which servers support browser tests.",
  },
  {
    path: "/stability",
    title: "Network Stability Test and Latency Monitor | SignalPulse",
    description:
      "Monitor HTTP response times for one, three or five minutes. Track jitter, slow responses and interrupted requests with a live network performance test.",
  },
] as const;
export type PublicPath = (typeof publicPages)[number]["path"];

export function pageMetadata(path: PublicPath): Metadata {
  const { title, description } = publicPages.find(
    (page) => page.path === path,
  )!;
  const url = absolute(path);
  const image = {
    url: absolute("/share.png"),
    width: 1200,
    height: 630,
    alt: "SignalPulse internet speed test for download, upload, ping and jitter",
  };
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: !preview, follow: true, "max-image-preview": "large" },
    openGraph: {
      type: "website",
      siteName: "SignalPulse",
      locale: "en_PH",
      url,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
