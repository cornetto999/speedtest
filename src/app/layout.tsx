import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Analytics } from "@/components/seo/analytics";
import { analyticsId, publicPages, origin } from "@/lib/seo";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/layout/app-shell";
const geist = Geist({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-geist-sans",
});
const mono = Geist_Mono({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-geist-mono",
});
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: { default: "SignalPulse", template: "%s | SignalPulse" },
  applicationName: "SignalPulse",
  // Personal, empty and administration views stay out of search by default.
  robots: { index: false, follow: false },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined,
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${geist.variable} ${mono.variable}`}>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
        {analyticsId && (
          <Analytics
            id={analyticsId}
            origin={origin}
            titles={Object.fromEntries(
              publicPages.map(({ path, title }) => [path, title]),
            )}
          />
        )}
      </body>
    </html>
  );
}
