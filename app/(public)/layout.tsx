'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BRAND } from '@/config/brand';
import BootsLogo from '@/components/BootsLogo';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isLanding = pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLanding) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isLanding]);

  // Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Header text color: light (white) text only when scrolled (navy bg),
  // dark text when not scrolled (landing = white/transparent bg, other pages = white bg)
  const useLightText = scrolled;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Nav */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
          scrolled
            ? 'bg-[var(--navy)]/95 backdrop-blur-md border-b border-white/10'
            : isLanding
              ? 'bg-white/80 backdrop-blur-sm'
              : 'bg-white border-b border-gray-100'
        }`}
      >
        <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <BootsLogo size="md" variant={useLightText ? 'light' : 'dark'} />
            <span className={`font-bold text-lg ${useLightText ? 'text-white' : 'text-[var(--navy)]'}`}>
              {BRAND.portalName}
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-6">
            <Link
              href="/products"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Products
            </Link>
            <Link
              href="/solutions"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Solutions
            </Link>
            <Link
              href="/trust"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Trust
            </Link>
            <Link
              href="/pricing"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Pricing
            </Link>
            <Link
              href="/blog"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Blog
            </Link>
            <Link
              href="/docs"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Docs
            </Link>
            <Link
              href="/releases"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Releases
            </Link>
            <Link
              href="/login"
              className={`text-sm font-medium transition-colors ${
                useLightText
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Log In
            </Link>
            <Link
              href="/signup"
              className="text-sm font-semibold bg-[var(--gold)] text-[var(--navy)] px-4 py-2 rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Start Free
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className={`md:hidden p-2 rounded-lg transition-colors ${
              useLightText ? 'text-white hover:bg-white/10' : 'text-gray-700 hover:bg-gray-100'
            }`}
            aria-label="Toggle menu"
          >
            {menuOpen ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
            )}
          </button>
        </nav>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden bg-[var(--navy)] border-t border-white/10 px-6 py-4 space-y-3">
            <Link href="/products" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Products
            </Link>
            <Link href="/solutions" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Solutions
            </Link>
            <Link href="/trust" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Trust
            </Link>
            <Link href="/pricing" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Pricing
            </Link>
            <Link href="/blog" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Blog
            </Link>
            <Link href="/docs" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Docs
            </Link>
            <Link href="/releases" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Releases
            </Link>
            <Link href="/login" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Log In
            </Link>
            <Link
              href="/signup"
              className="block text-center text-sm font-semibold bg-[var(--gold)] text-[var(--navy)] px-4 py-2.5 rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Start Free
            </Link>
          </div>
        )}
      </header>

      {/* Spacer for fixed nav (non-landing pages need it) */}
      {!isLanding && <div className="h-16" />}

      {/* Page content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-[var(--navy)] border-t border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <BootsLogo size="md" variant="light" />
                <span className="font-bold text-white">
                  {BRAND.companyName}
                </span>
              </div>
              <p className="text-sm text-white/50">{BRAND.tagline}</p>
              <p className="text-sm text-white/50 mt-1">{BRAND.locationFull}</p>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-[var(--gold)] mb-3">
                Product
              </h4>
              <ul className="space-y-2 text-sm text-white/50">
                <li>
                  <Link href="/products" className="hover:text-white transition-colors">
                    Products
                  </Link>
                </li>
                <li>
                  <Link href="/solutions" className="hover:text-white transition-colors">
                    Solutions
                  </Link>
                </li>
                <li>
                  <Link href="/trust" className="hover:text-white transition-colors">
                    Trust
                  </Link>
                </li>
                <li>
                  <Link href="/pricing" className="hover:text-white transition-colors">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-white transition-colors">
                    Get Started
                  </Link>
                </li>
                <li>
                  <Link href="/blog" className="hover:text-white transition-colors">
                    Blog
                  </Link>
                </li>
                <li>
                  <Link href="/docs" className="hover:text-white transition-colors">
                    Docs
                  </Link>
                </li>
                <li>
                  <Link href="/releases" className="hover:text-white transition-colors">
                    Releases
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-[var(--gold)] mb-3">
                Account
              </h4>
              <ul className="space-y-2 text-sm text-white/50">
                <li>
                  <Link href="/login" className="hover:text-white transition-colors">
                    Log In
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-white transition-colors">
                    Sign Up
                  </Link>
                </li>
              </ul>

              <h4 className="font-semibold text-sm text-[var(--gold)] mb-3 mt-6">
                Legal
              </h4>
              <ul className="space-y-2 text-sm text-white/50">
                <li>
                  <Link href="/privacy" className="hover:text-white transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition-colors">
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 text-center text-xs text-white/30">
            &copy; {new Date().getFullYear()} {BRAND.companyName}. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
