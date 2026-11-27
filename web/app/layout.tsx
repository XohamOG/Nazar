import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nazar — verified answers about the physical world, for AI agents",
  description:
    "Commit-reveal attestations from one-device-one-verifier Seeker phones, paid in USDC on Solana, so AI agents can buy verified answers about the physical world.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="wrap">
          <nav className="nav">
            <Link href="/" className="brand">
              <span className="amulet" aria-hidden />
              <span>
                Nazar <small>नज़र</small>
              </span>
            </Link>
            <div className="navlinks">
              <Link href="/">Ask</Link>
              <Link href="/facts">Facts</Link>
              <a href="https://github.com/XohamOG/nazar" target="_blank" rel="noreferrer">
                GitHub
              </a>
            </div>
          </nav>
          {children}
          <footer className="foot">
            Built at the Dev3pack Global Hackathon (Mumbai), Nov 2026 · Solana devnet · Firecrawl · ElevenLabs · Supabase ·
            Solana Mobile. Payments use a devnet test token (tUSDC).
          </footer>
        </div>
      </body>
    </html>
  );
}
