import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

const instrument = localFont({
  variable: "--font-instrument",
  src: [
    { path: "../fonts/instrument-sans-400.woff2", weight: "400" },
    { path: "../fonts/instrument-sans-500.woff2", weight: "500" },
    { path: "../fonts/instrument-sans-600.woff2", weight: "600 700" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://asknine.vercel.app"),
  title: { default: "Ask Nine", template: "%s · Ask Nine" },
  description: "Pay a shop you don’t know, and your clothes might never come. Here, most of the money waits until nine buyers say theirs did.",
  // Each page's own title and description fill in the rest.
  openGraph: { type: "website", siteName: "Ask Nine", locale: "en_GB" },
  twitter: { card: "summary" },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={instrument.variable}>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
