'use client';

/**
 * A box to ask Sarama about one pet's search, and what she answers.
 *
 * Founder, 2026-12-27: "where can they see their AI companion that helps
 * them through every step?", and of how she answers: "Haiku with a limit
 * we can give to people. Keep it $10 limit for me right nnow as a dev".
 *
 * She is offered only to someone who has a limit
 * (GET /api/sarama/companion): to everyone else this draws nothing, and
 * the page is as it was. What she may say, and what it costs, are the
 * server's (app/lib/sarama/companion.js, app/lib/sarama/budget.js). The
 * questions and answers live in this box while the page is open and are
 * stored nowhere.
 *
 * `inside`: it stands in Sarama's own card, on the page of someone running
 * a search (app/cases/[caseNumber]/components/OwnerDesk.js), where she is
 * already drawn: the box then has no frame and no second picture of her.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Send } from 'lucide-react';
import { SaramaPose } from '@/app/mission-control/components/Sarama';

const LOOK = {
  dark: {
    box: 'border-white/15 bg-white/5',
    head: 'text-white',
    body: 'text-midnight-100',
    soft: 'text-midnight-300',
    asked: 'text-midnight-300',
    field: '!border-white/20 !bg-white/[0.06] text-white placeholder:text-midnight-400',
    send: 'bg-white text-midnight-900',
  },
  light: {
    box: 'border-midnight-200 bg-midnight-50',
    head: 'text-midnight-900',
    body: 'text-midnight-800',
    soft: 'text-midnight-600',
    asked: 'text-midnight-600',
    field: '!border-midnight-300 !bg-white text-midnight-900 placeholder:text-midnight-500',
    send: 'bg-midnight-900 text-white',
  },
};

// The site's rule for every text field (white, 8 px corners: app/globals.css) outranks a plain class, so the
// field's own look above is said with "!".
const money = (cents) => `$${(Math.max(0, Number(cents) || 0) / 100).toFixed(2)}`;
const CANNOT = 'Sarama could not answer just now. Ask again in a minute.';

export default function AskSarama({ caseNumber, name, dark = false, inside = false, className = '' }) {
  const [allowance, setAllowance] = useState(null);
  const [turns, setTurns] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const end = useRef(null);
  const fieldId = useId();
  const { status } = useSession();

  // A limit belongs to an account, so only someone signed in is asked about: a visitor's page makes no request.
  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    let live = true;
    fetch('/api/sarama/companion', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : { on: false }))
      .then((data) => live && setAllowance(data))
      .catch(() => live && setAllowance({ on: false }));
    return () => {
      live = false;
    };
  }, [status]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [turns, busy]);

  // Nobody without a limit is shown her box: their page is as it was.
  if (status !== 'authenticated' || !allowance?.on || !caseNumber) return null;

  const t = LOOK[dark ? 'dark' : 'light'];
  const usedUp = allowance.leftCents <= 0;

  const ask = async (event) => {
    event.preventDefault();
    const question = text.trim();
    if (!question || busy || usedUp) return;
    setBusy(true);
    setNote('');
    try {
      const res = await fetch('/api/sarama/companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ caseNumber, message: question, history: turns }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === 'LIMIT_REACHED') setAllowance((a) => ({ ...a, leftCents: 0 }));
        setNote(data.error || CANNOT);
        return;
      }
      setTurns((was) => [...was, { role: 'user', content: question }, { role: 'assistant', content: String(data.reply || '') }].slice(-8));
      setText('');
      setAllowance((a) => ({ ...a, limitCents: data.limitCents ?? a.limitCents, leftCents: data.leftCents ?? a.leftCents }));
    } catch {
      setNote(CANNOT);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Ask Sarama" className={`flex flex-col gap-2.5 ${inside ? '' : `rounded-2xl border p-3 ${t.box}`} ${className}`}>
      <div className="flex items-center gap-2.5">
        {!inside && <SaramaPose pose={busy ? 'sniff' : 'ask'} size={36} still />}
        <h2 className={`min-w-0 flex-1 font-bold ${inside ? 'text-[13px] leading-[18px]' : 'text-[15px] leading-5'} ${t.head}`}>Ask Sarama</h2>
        <p className={`shrink-0 text-xs font-semibold ${t.soft}`}>
          {money(allowance.leftCents)} left of {money(allowance.limitCents)}
        </p>
      </div>

      {turns.length > 0 && (
        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto" aria-live="polite">
          {turns.map((turn, i) =>
            turn.role === 'user' ? (
              <p key={i} className={`text-[13px] font-semibold leading-[19px] ${t.asked}`}>
                {turn.content}
              </p>
            ) : (
              <p key={i} className={`whitespace-pre-line text-[15px] font-medium leading-[22px] ${t.body}`}>
                {turn.content}
              </p>
            )
          )}
          <span ref={end} />
        </div>
      )}
      {busy && <p className={`text-[13px] font-medium leading-[19px] ${t.soft}`}>Sarama is reading the plan for {name || 'this pet'}.</p>}
      {note && (
        <p role="status" className={`text-[13px] font-semibold leading-[19px] ${t.head}`}>
          {note}
        </p>
      )}

      {usedUp ? (
        <p className={`text-[13px] font-medium leading-[19px] ${t.soft}`}>Your Sarama limit is used up.</p>
      ) : (
        <form method="post" onSubmit={ask} className="flex items-center gap-2">
          <label className="sr-only" htmlFor={fieldId}>
            Ask Sarama about the search
          </label>
          <input
            id={fieldId}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={600}
            autoComplete="off"
            placeholder="Ask Sarama about the search"
            className={`h-11 min-w-0 flex-1 !rounded-xl border px-3 font-medium ${t.field}`}
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Ask" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:opacity-50 ${t.send}`}>
            <Send className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </form>
      )}
    </section>
  );
}
