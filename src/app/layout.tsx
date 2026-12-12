import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://card-meta.vercel.app"
).replace(/\/+$/, "");

export const metadata: Metadata = { metadataBase: new URL(APP_URL), openGraph: { siteName: "Card Meta", type: "website", images: [{ url: "/logo.png", width: 512, height: 512, alt: "Card Meta" }] }, twitter: { card: "summary", images: ["/logo.png"] },
  title: "Card Meta | Duel Links Decks, Tier List and News",

  description:
    "Duel Links platform with competitive decks, tier list, cards, tournaments and meta news.",

  applicationName: "Card Meta",

  keywords: [
    "Yu-Gi-Oh!",
    "Duel Links",
    "Card Meta",
    "Deck",
    "Deck Builder",
    "Tier List",
    "Meta",
    "Cards",
    "Database",
    "Yu-Gi-Oh! Duel Links",
  ],

  authors: [
    {
      name: "Card Meta",
    },
  ],

  creator: "Card Meta",

};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`
        ${geistSans.variable}
        ${geistMono.variable}
        h-full
        antialiased
      `}
      suppressHydrationWarning
    >
      <body
        className="
          min-h-screen
          flex
          flex-col
          antialiased
        "
      >
        <Navbar />

        <main
          id="main-content"
          className="flex-1"
        >
          {children}
        </main>

        <Footer />
      </body>
    </html>
  );
}


