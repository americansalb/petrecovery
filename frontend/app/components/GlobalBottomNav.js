'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Home, Search, PawPrint, Plus, Shield } from 'lucide-react';
import { hidesBottomNav } from '@/app/lib/navChrome';
import ReportChooser from './ReportChooser';

/**
 * Four tabs and the Report button, identical for every person on every
 * route. Nothing here is conditional: a tab bar that reshuffles as you
 * move around reads as broken. Person-specific destinations live in the
 * drawer's "your places" rows, not in these slots.
 *
 * Home goes to /home (app/home/route.js), which sends a signed-in person to
 * their dashboard, as this tab always did, and a signed-out person to the
 * homepage. It used to point straight at /dashboard, which sent a
 * signed-out person to the sign-in page.
 *
 * Rescue Forces has a seat here since 2026-12: helping is half of what the
 * site is for, and on a phone it was only in the menu. It took the seat
 * Shelters had; Shelters is in the menu and the top bar.
 * (docs/LAUNCH_PLAN_2026-12.md.) /care sends signed-in people straight to
 * /pets (app/care/CareGate.js), so one Pet Care tab serves guests and members.
 */
const LEFT_TABS = [
  { href: '/home', icon: Home, label: 'Home', match: ['/', '/dashboard'] },
  { href: '/lost-and-found', icon: Search, label: 'Lost & Found', alsoActive: ['/cases', '/lost-pet'] },
];

const RIGHT_TABS = [
  { href: '/rescue-forces', icon: Shield, label: 'Rescue Forces', alsoActive: ['/divisions', '/volunteer', '/patrol'] },
  { href: '/care', icon: PawPrint, label: 'Pet Care', alsoActive: ['/pets'] },
];

export default function GlobalBottomNav() {
  const pathname = usePathname();
  const leftItems = LEFT_TABS;
  const rightItems = RIGHT_TABS;
  // The "+" asks lost or found before either wizard opens (ReportChooser).
  const [chooser, setChooser] = useState(false);
  useEffect(() => setChooser(false), [pathname]);

  // Shared chrome policy (app/lib/navChrome.js): hidden only inside
  // immersive takeovers and focused flows whose own fixed bars would
  // collide with this one. Everywhere else this bar is always present.
  if (hidesBottomNav(pathname)) return null;

  const renderItem = (item) => {
    const isActive = item.match
      ? item.match.includes(pathname)
      : pathname.startsWith(item.href) || (item.alsoActive || []).some((p) => pathname.startsWith(p));
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={false}
        aria-current={isActive ? 'page' : undefined}
        className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
          isActive ? 'text-midnight-900' : 'text-slate-500 hover:text-slate-700'
        }`}
      >
        <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : ''}`} />
        <span className={`text-[11px] mt-1 whitespace-nowrap tracking-tight ${isActive ? 'font-semibold' : 'font-medium'}`}>
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 lg:hidden">
      <div className="flex items-center justify-around h-16 px-1 max-w-lg mx-auto">
        {leftItems.map(renderItem)}

        {/* Report: the one action that matters most, front and center */}
        <button
          type="button"
          onClick={() => setChooser(true)}
          aria-haspopup="dialog"
          aria-expanded={chooser}
          aria-label="Report a lost or found pet"
          className="flex flex-col items-center justify-center flex-1 h-full -mt-6"
        >
          <span className="w-14 h-14 rounded-full bg-flash-400 bg-gradient-to-b from-flash-300 to-flash-400 border-4 border-white shadow-lg shadow-flash-400/40 flex items-center justify-center text-midnight-900 active:scale-95 transition-transform">
            <Plus className="w-7 h-7 stroke-[2.5]" />
          </span>
          <span className="text-[11px] mt-0.5 font-semibold text-midnight-900">Report</span>
        </button>
        <ReportChooser open={chooser} onClose={() => setChooser(false)} />

        {rightItems.map(renderItem)}
      </div>
      {/* Safe area padding for phones with home indicators */}
      <div className="h-safe-area-inset-bottom bg-white" />
    </nav>
  );
}
