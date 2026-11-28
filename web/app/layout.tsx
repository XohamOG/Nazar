import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource/hind/400.css";
import "@fontsource/hind/500.css";
import "@fontsource/hind/600.css";
import "@fontsource/hind/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nazar: verified answers about real places, for AI agents",
  description:
    "Commit-reveal attestations from one-device-one-verifier Seeker phones, paid in USDC on Solana, so AI agents can buy verified answers about the physical world.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="wrap">
          <nav className="nav" aria-label="Main">
            <Link href="/" className="brand">
              <span className="amulet" aria-hidden />
              <span>
                Nazar <span className="hi" lang="hi">नज़र</span>
              </span>
            </Link>
            <div className="navlinks">
              <Link href="/">Ask</Link>
              <Link href="/facts">Facts</Link>
              <a href="https://github.com/XohamOG/Nazar" target="_blank" rel="noreferrer">
                Code
              </a>
            </div>
          </nav>
          {children}
          <footer className="foot">
            <p>
            Built in Mumbai for the Dev3pack Global Hackathon, November 2026. Runs on Solana devnet and pays in a devnet test
            token (tUSDC), not real money. Uses Firecrawl, ElevenLabs, Supabase and Solana Mobile.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
