import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-mono-face" });

export const metadata: Metadata = {
  metadataBase: new URL("https://asknine.vercel.app"),
  title: { default: "Ask Nine", template: "%s · Ask Nine" },
  description: "Preorder together. The shop gets paid when buyers say it came.",
  // Each page's own title and description fill in the rest.
  openGraph: { type: "website", siteName: "Ask Nine", locale: "en_GB" },
  twitter: { card: "summary" },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
