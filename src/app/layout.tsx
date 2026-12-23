import type { Metadata, Viewport } from "next";
import { Anybody, Plus_Jakarta_Sans, Vollkorn } from "next/font/google";
import type { ReactNode } from "react";
import { company } from "@/content/travel";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });

// Painted on the coach only (see busPaint.ts), so the page can change fonts without touching the bus.
const busSign = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-bus-sign", preload: false });
const busLivery = Vollkorn({ subsets: ["latin"], variable: "--font-livery", preload: false });

export const metadata: Metadata = {
  title: `${company.name}, travel bus antarkota`,
  description: company.intro,
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${sans.variable} ${busSign.variable} ${busLivery.variable}`}>
      <body>{children}</body>
    </html>
  );
}
