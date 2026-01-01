import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bitcoin Stack Manager",
  description: "Local-first Bitcoin portfolio tracker with UTXO management, cost basis calculation, and security best practices",
};

const navLinks = [
  { href: "/", label: "Dashboard" },
  { href: "/utxos", label: "UTXOs" },
  { href: "/cost-basis", label: "Cost Basis" },
  { href: "/security", label: "Security" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background`}
      >
        <div className="flex min-h-screen flex-col">
          {/* Header */}
          <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-sm">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
              <Link href="/" className="flex items-center gap-2">
                <span className="text-2xl">₿</span>
                <span className="font-semibold text-lg">Stack Manager</span>
              </Link>
              <nav className="flex items-center gap-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1">
            <div className="mx-auto max-w-6xl px-4 py-8">
              {children}
            </div>
          </main>

          {/* Footer */}
          <footer className="border-t border-border py-4">
            <div className="mx-auto max-w-6xl px-4 text-center text-sm text-muted-foreground">
              <p>All data stored locally in your browser. Your keys, your coins, your privacy.</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
