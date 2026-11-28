import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: { default: "EthioBio — Discover the People. Understand Their Stories.", template: "%s · EthioBio" },
  description: "A credible, source-cited knowledge platform about Ethiopian people in Ethiopia and the diaspora. English and Amharic.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="font-serif text-2xl font-bold text-green-800 no-underline">
            Ethio<span className="text-gold-500">Bio</span>
          </Link>
          <nav className="flex flex-wrap gap-4 text-sm font-semibold">
            <Link href="/people">Browse</Link>
            <Link href="/connections">Connections</Link>
            <Link href="/methodology">How we verify</Link>
            <Link href="/research">Research files</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-sm text-muted sm:px-6">
            <span>EthioBio {config.version} · Discover the People. Understand Their Stories. · የኢትዮጵያ ሰዎች</span>
            <span>Facts from public sources, each one cited. <Link href="/methodology">Corrections &amp; removals</Link></span>
          </div>
        </footer>
      </body>
    </html>
  );
}
