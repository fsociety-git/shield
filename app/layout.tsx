import type { Metadata, Viewport } from "next";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "./globals.css";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://shield.amansploit.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Shield by amansploit — impersonation response",
  description:
    "Free emergency response for social media impersonation in India. Mobilise your friends to report a fake account, preserve evidence, and draft your cybercrime complaint. No signup.",
  applicationName: "Shield",
  openGraph: { siteName: "Shield by amansploit", type: "website" },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#070a0e",
  width: "device-width",
  initialScale: 1,
  // Never block zoom. Users may be visually impaired, on a cracked screen, or
  // squinting at a verification code they have to retype.
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
