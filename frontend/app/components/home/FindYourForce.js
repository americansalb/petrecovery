'use client';

/**
 * "Find your Rescue Force": a town or ZIP, answered in place with the force
 * that covers it or the offer to start one. Used on the homepage and on the
 * Volunteer page.
 */

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { cn } from '@/components/ui';

export default function FindYourForce() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null); // null until the first search
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  // Search in place - nobody gets shipped to another page mid-thought.
  const go = async (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q || searching) return;
    setSearching(true);
    setError('');
    try {
      const res = await fetch(`/api/rescue-forces?search=${encodeURIComponent(q)}&radius=25&country=US`);
      if (!res.ok) throw new Error('search failed');
      const data = await res.json();
      setResults((data.cities || []).slice(0, 4));
    } catch {
      setResults(null);
      setError('Search hit a snag. Try again, or browse all forces.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="w-full lg:w-[460px] lg:shrink-0 rounded-[20px] md:rounded-3xl bg-white text-midnight-900 p-[22px] md:p-8">
      <form method="post" onSubmit={go} className="flex flex-col gap-3 md:gap-3.5">
        <label htmlFor="home-force" className={cn('font-display', 'text-[22px] md:text-2xl font-bold tracking-[-0.02em]')}>
          Find your Rescue Force
        </label>
        <p className="text-[15px] leading-normal text-midnight-600">
          Every force covers a real place. Enter your city or ZIP to find yours, or be the
          neighbor who starts it.
        </p>
        <div className="relative">
          <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-midnight-400" />
          <input
            id="home-force"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="City or ZIP"
            autoComplete="postal-code"
            className="w-full h-[52px] md:h-14 rounded-[14px] border border-midnight-300 bg-white pl-11 pr-4 text-base text-midnight-900 placeholder:text-midnight-400 focus:outline-none focus:border-flash-500 focus:ring-4 focus:ring-flash-100"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="h-[52px] md:h-14 rounded-[14px] bg-flash-400 hover:bg-flash-300 disabled:opacity-60 text-midnight-900 text-base md:text-[17px] font-bold transition-colors"
        >
          {searching ? 'Searching…' : 'Find my Rescue Force'}
        </button>
      </form>

      {error && <p className="text-rose-600 text-sm font-semibold mt-4">{error}</p>}

      {results !== null && (
        <div className="mt-4 space-y-2.5">
          {results.length === 0 && (
            <p className="text-midnight-600 text-sm">
              No matches for &ldquo;{query}&rdquo;. Try your city name or a ZIP code.
            </p>
          )}
          {results.map((c) =>
            c.exists && c.squad ? (
              <Link
                key={`${c.city}-${c.state}`}
                href={`/rescue-forces/${c.squad.id}`}
                className="group flex items-center gap-3 rounded-2xl border border-midnight-200 bg-midnight-50 hover:border-flash-400 hover:bg-flash-50 px-4 py-3 transition-colors"
              >
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-midnight-900 truncate">{c.squad.name}</span>
                  <span className="block text-midnight-600 text-sm truncate">
                    {c.city}, {c.state} · {c.squad.memberCount} member{c.squad.memberCount !== 1 ? 's' : ''}
                    {c.squad.successfulReunions > 0 && ` · ${c.squad.successfulReunions} reunions`}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-bold shrink-0">
                  View <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            ) : (
              <Link
                key={`${c.city}-${c.state}`}
                href={`/rescue-forces?q=${encodeURIComponent(`${c.city}, ${c.state}`)}`}
                className="group flex items-center gap-3 rounded-2xl border-2 border-dashed border-midnight-300 hover:border-flash-400 px-4 py-3 transition-colors"
              >
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-midnight-900 truncate">{c.city}, {c.state}</span>
                  <span className="block text-midnight-600 text-sm">No force yet. Be the neighbor who starts it</span>
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-bold shrink-0">
                  Start it <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            )
          )}
        </div>
      )}

      <Link
        href="/rescue-forces"
        className="mt-2 flex justify-center py-2 text-[15px] font-semibold text-midnight-700 underline underline-offset-4 hover:text-midnight-900"
      >
        Browse all forces
      </Link>
    </div>
  );
}
