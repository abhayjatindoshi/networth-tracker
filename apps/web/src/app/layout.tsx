import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { HouseholdSwitcher } from "./components/HouseholdSwitcher";

export const metadata: Metadata = {
  title: "Net Worth Tracker",
  description: "Track your net worth automatically from your bank emails",
};

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/accounts", label: "Accounts" },
  { href: "/email", label: "Email" },
  { href: "/household/settings", label: "Settings" },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 antialiased">
        <nav className="border-b border-gray-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <div className="flex items-center gap-8">
              <Link href="/dashboard" className="text-lg font-bold text-gray-900">
                Net Worth Tracker
              </Link>
              <div className="hidden items-center gap-1 sm:flex">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="rounded-md px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
            <HouseholdSwitcher />
          </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
