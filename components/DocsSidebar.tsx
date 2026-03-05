'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ChevronRight, Menu, X } from 'lucide-react';

interface DocNavPage {
  slug: string;
  title: string;
}

interface DocNavSection {
  section: string;
  label: string;
  pages: DocNavPage[];
}

interface DocsSidebarProps {
  sections: DocNavSection[];
}

export default function DocsSidebar({ sections }: DocsSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Determine which sections should be expanded (the one containing the active page)
  const activeSectionKey = sections.find((s) =>
    s.pages.some((p) => pathname === `/docs/${p.slug}`)
  )?.section;

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const s of sections) {
      initial[s.section] = s.section === activeSectionKey || s.section === sections[0]?.section;
    }
    return initial;
  });

  function toggleSection(section: string) {
    setExpanded((prev) => ({ ...prev, [section]: !prev[section] }));
  }

  const sidebar = (
    <nav className="space-y-4">
      {sections.map((group) => (
        <div key={group.section}>
          <button
            onClick={() => toggleSection(group.section)}
            className="flex items-center justify-between w-full text-xs font-semibold uppercase tracking-wider text-gray-400 hover:text-gray-600 transition-colors px-3 py-1"
          >
            {group.label}
            <ChevronRight
              size={14}
              className={`transition-transform ${expanded[group.section] ? 'rotate-90' : ''}`}
            />
          </button>

          {expanded[group.section] && (
            <div className="mt-1 space-y-0.5">
              {group.pages.map((page) => {
                const href = `/docs/${page.slug}`;
                const isActive = pathname === href;
                return (
                  <Link
                    key={page.slug}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[var(--gold)]/10 text-[var(--gold-dark)]'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    {page.title}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile toggle */}
      <div className="lg:hidden mb-4">
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
        >
          {mobileOpen ? <X size={16} /> : <Menu size={16} />}
          {mobileOpen ? 'Close menu' : 'Documentation menu'}
        </button>

        {mobileOpen && (
          <div className="mt-2 p-4 bg-white rounded-xl border border-gray-200 shadow-sm">
            {sidebar}
          </div>
        )}
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:block w-56 shrink-0 sticky top-24 self-start max-h-[calc(100vh-8rem)] overflow-y-auto">
        {sidebar}
      </div>
    </>
  );
}
