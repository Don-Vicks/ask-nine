import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

const bricolage = localFont({
  variable: "--font-bricolage",
  src: [
    { path: "./fonts/Bricolage-SemiBold.ttf", weight: "500 600" },
    { path: "./fonts/Bricolage-Bold.ttf", weight: "700" },
    { path: "./fonts/Bricolage-ExtraBold.ttf", weight: "800" },
  ],
});

export const metadata: Metadata = {
  title: { default: "Ask Nine", template: "%s · Ask Nine" },
  description: "Preorder together. The seller is paid when buyers say it came.",
};
export const viewport: Viewport = { themeColor: "#1b4b44" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={bricolage.variable}>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
