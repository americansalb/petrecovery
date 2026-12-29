'use client';

/**
 * ReportChooser - the ways to report, asked before any of them opens.
 *
 * The tab bar's yellow "+" used to open the lost-pet wizard straight away,
 * and people who had FOUND an animal landed on "What kind of pet is
 * missing?", backed out, and hunted for the other path. Now the "+" asks
 * the one question that matters first. Same sheet for every person on every
 * route; nothing in it depends on who is signed in.
 *
 * "Seen" is the third since 2026-12-29 (founder: "Should there be a third
 * category of "seen""): an animal that got away, posted with no name or
 * number. So Found says what sets it apart: the pet is with you.
 */

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Eye, PawPrint, Search, X } from 'lucide-react';

/*
 * Three ways, three kinds of card (founder, 2026-12-29: "The different buttons
 * should be diffenettiated in some way"): lost is solid yellow and found solid
 * midnight, as the home page's two doors are, and seen has a broken line round
 * it, as its pin on the map has, because nobody has the animal.
 */
const WAYS = [
  { href: '/report/new', icon: Search, title: 'My pet is lost', body: 'Post the alert and get the flyer.', card: 'bg-flash-400 text-midnight-900', tile: 'bg-midnight-900 text-white', go: 'bg-midnight-900 text-white' },
  { href: '/report/found', icon: PawPrint, title: 'I have a pet I found', body: 'It is with me.', card: 'bg-midnight-900 text-white', tile: 'bg-flash-400 text-midnight-900', go: 'bg-white text-midnight-900' },
  { href: '/report/seen', icon: Eye, title: 'I saw one, it got away', body: 'Where and when. No name or number.', card: 'border-2 border-dashed border-midnight-900 bg-white text-midnight-900', tile: 'bg-flash-400 text-midnight-900', go: 'border-2 border-midnight-900 text-midnight-900' },
];

export default function ReportChooser({ open, onClose }) {
  const firstRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    firstRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-labelledby="report-chooser-title">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-midnight-950/60" />
      <div className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-midnight-900 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="report-chooser-title" className="text-xl font-extrabold tracking-tight">
            Which one happened?
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-xl bg-midnight-100 text-midnight-900 hover:bg-midnight-200">
            <X size={20} />
          </button>
        </div>
        <div className="mt-4 grid gap-3">
          {WAYS.map((w, i) => (
            <Link key={w.href} ref={i === 0 ? firstRef : undefined} href={w.href} onClick={onClose} className={`flex min-h-[88px] items-center gap-4 rounded-[22px] p-4 no-underline ${w.card}`}>
              <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[15px] ${w.tile}`}>
                <w.icon className="h-[26px] w-[26px]" strokeWidth={2.25} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] font-extrabold leading-6 tracking-tight">{w.title}</span>
                <span className="mt-0.5 block text-[15px] leading-5 opacity-85">{w.body}</span>
              </span>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${w.go}`}>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
