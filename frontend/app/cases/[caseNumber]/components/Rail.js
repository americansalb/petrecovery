'use client';

import { useEffect, useRef } from 'react';
import { ChevronRight, X } from 'lucide-react';

/**
 * Everything on a pet's page that is not the search itself, in one card:
 * one line that says the thing worth knowing now, and a row of five names.
 * Nothing under a name is on the screen until it is asked for, and one is
 * open at a time.
 *
 * Founder, 2026-12-30: "The rescue seearch screen still looks to be a nmess
 * cluttered". On a laptop the page had about 200 words and 35 things to tap
 * before anyone scrolled: a column of cards on each side of the map, each
 * already folded once. Folding a card leaves its heading, its count and its
 * arrow. A name in a row leaves a word.
 *
 * The bodies stay in the page while they are closed: the flyers say whether
 * there are any (RecoveryKitPanel), and a form half filled in is still there
 * when its reader comes back to it.
 *
 * `lead`: { id, face, text, aside, note, title, body }, the one line. `tabs`: [{ id, label, icon,
 * count, news, title, note, body }]. `open`: the id that is open, or ''.
 */
export default function Rail({ lead = null, tabs, open, onOpen, narrow = false, label }) {
  const box = useRef(null);
  const was = useRef(open);
  // On a phone what opens is brought up under the row of names, clear of the bars.
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (open && narrow) box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [open, narrow]);
  const all = [lead, ...tabs].filter(Boolean);
  const toggle = (id) => onOpen(open === id ? '' : id);
  return (
    <section ref={box} aria-label={label} className={`scroll-mt-20 overflow-hidden bg-white ${narrow ? 'rounded-2xl ring-1 ring-midnight-200' : 'rounded-2xl shadow-[0_10px_15px_-3px_rgba(15,23,42,0.16),0_4px_6px_-4px_rgba(15,23,42,0.1)]'}`}>
      {lead && (
        <div className={open === lead.id ? 'bg-midnight-50' : ''}>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => toggle(lead.id)} aria-expanded={open === lead.id} aria-controls={`rail-${lead.id}`} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2.5 py-2 pl-3 pr-3 text-left">
              {lead.face}
              <span ref={lead.lookRef || null} className="flex min-w-0 flex-1 items-center gap-2 text-[16px] font-bold leading-5 text-midnight-900">{open === lead.id ? lead.title : lead.text}</span>
              <ChevronRight className={`h-[18px] w-[18px] shrink-0 text-midnight-400 transition-transform ${open === lead.id ? 'rotate-90' : ''}`} aria-hidden="true" />
            </button>
            {lead.aside}
          </div>
          {lead.note}
        </div>
      )}
      <div className={`grid ${lead ? 'border-t border-midnight-100' : ''}`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => toggle(t.id)}
            aria-expanded={open === t.id}
            aria-controls={`rail-${t.id}`}
            className={`relative flex h-[62px] min-h-0 min-w-0 flex-col items-center justify-center gap-1 text-[13px] font-semibold leading-4 transition-colors ${open === t.id ? 'text-midnight-900' : 'text-midnight-500 hover:text-midnight-900'}`}
          >
            <span className="relative flex items-center gap-1">
              {t.face || <t.icon className={`h-[23px] w-[23px] ${t.tint || 'text-midnight-700'}`} strokeWidth={2.1} aria-hidden="true" />}
              {/* How much is in it: a count anyone can check by opening it. */}
              {t.count ? <span className="text-[15px] font-bold leading-5 tabular-nums text-midnight-900">{t.count}</span> : null}
              {t.news && <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-orange-500 ring-2 ring-white" />}
            </span>
            {t.label}
            {t.news && <span className="sr-only">, {t.news}</span>}
            {open === t.id && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-flash-400" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {all.map((t) => (
        <div key={t.id} id={`rail-${t.id}`} hidden={open !== t.id} className="rf-rail-body border-t border-midnight-100 px-4 pb-4 pt-3">
          {/* The one line is its own heading, and closes as it opened. */}
          <div className={t === lead ? 'hidden' : 'mb-2.5 flex items-start justify-between gap-3'}>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold leading-6 text-midnight-900">{t.title || t.label}</h2>
              {t.sub && <p className="text-[13px] font-medium leading-[19px] text-midnight-600">{t.sub}</p>}
            </div>
            <button type="button" onClick={() => onOpen('')} aria-label="Close" className="-mr-1.5 -mt-1 flex h-9 min-h-0 w-9 min-w-0 shrink-0 items-center justify-center rounded-lg text-midnight-500 hover:bg-midnight-50 hover:text-midnight-900">
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
          {t.body}
        </div>
      ))}
    </section>
  );
}
