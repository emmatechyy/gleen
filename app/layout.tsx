import type { Metadata, Viewport } from "next";
// Self-hosted fonts (Latin subset), so the build never depends on a font CDN.
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gleen: what a regular crypto buy would have given you",
  description: "Pick a coin, the currency you are paid in, an amount and how often you would buy. Gleen prints a receipt from the past year of CoinMarketCap prices.",
};
export const viewport: Viewport = { themeColor: "#ecebe6", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
