import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import type { ReactNode } from "react";
import { SHARE } from "@/lib/share";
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
  openGraph: { type: "website", siteName: "Ask Nine", locale: "en_GB", images: SHARE },
  twitter: { card: "summary_large_image", images: SHARE },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={instrument.variable}>
      <body className="font-sans">
        <Providers>
          {children}
          <Foot />
        </Providers>
      </body>
    </html>
  );
}

const foot = "inline-flex min-h-11 items-center font-medium text-ink underline";

/** Under every page. Our server only checks preorders that give people a day or more to answer. */
const Foot = () => (
  <footer className="mx-auto max-w-[1240px] px-6 pb-8 pt-4 text-[14px] leading-[1.5] text-soft sm:px-8">
    <div className="border-t border-rule pt-4">
      <p className="max-w-[640px]">
        Ask Nine is a test, on Stellar’s test network. The rules and the money are on Stellar, not with us. A preorder
        moves to its next step when someone has its page open, or when we check, every morning and evening. A practice
        one only moves while its page is open. Stock photos are from Unsplash.
      </p>
      <div className="flex flex-wrap items-center gap-x-6">
        <Link href="/#questions" className={foot}>
          Questions
        </Link>
        <Link href="/shop" className={foot}>
          For shops
        </Link>
        <p className="sm:ml-auto">Made by Victor Shallangwa</p>
      </div>
    </div>
  </footer>
);
