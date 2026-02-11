import Link from 'next/link';
import { BRAND } from '@/config/brand';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col">
      {/* Nav */}
      <header className="border-b border-gray-100">
        <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <img
              src={BRAND.logoUrl}
              alt={BRAND.companyShort}
              className="w-9 h-9 rounded-lg object-cover"
            />
            <span className="font-bold text-[var(--navy)] text-lg">
              {BRAND.companyShort}
            </span>
          </Link>

          <div className="flex items-center gap-6">
            <Link
              href="/pricing"
              className="text-sm font-medium text-gray-600 hover:text-[var(--navy)] transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium text-gray-600 hover:text-[var(--navy)] transition-colors"
            >
              Log In
            </Link>
            <Link
              href="/signup"
              className="text-sm font-semibold bg-[var(--gold)] text-[var(--navy)] px-4 py-2 rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Sign Up Free
            </Link>
          </div>
        </nav>
      </header>

      {/* Page content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-gray-100 bg-gray-50">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <img
                  src={BRAND.logoUrl}
                  alt={BRAND.companyShort}
                  className="w-8 h-8 rounded-lg object-cover"
                />
                <span className="font-bold text-[var(--navy)]">
                  {BRAND.companyName}
                </span>
              </div>
              <p className="text-sm text-gray-500">{BRAND.tagline}</p>
              <p className="text-sm text-gray-400 mt-1">{BRAND.locationFull}</p>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-[var(--navy)] mb-3">
                Product
              </h4>
              <ul className="space-y-2 text-sm text-gray-500">
                <li>
                  <Link href="/pricing" className="hover:text-[var(--navy)] transition-colors">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-[var(--navy)] transition-colors">
                    Get Started
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-[var(--navy)] mb-3">
                Account
              </h4>
              <ul className="space-y-2 text-sm text-gray-500">
                <li>
                  <Link href="/login" className="hover:text-[var(--navy)] transition-colors">
                    Log In
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-[var(--navy)] transition-colors">
                    Sign Up
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-gray-200 text-center text-xs text-gray-400">
            &copy; {new Date().getFullYear()} {BRAND.companyName}. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
