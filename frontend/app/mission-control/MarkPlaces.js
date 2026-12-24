'use client';

/**
 * The card for putting flyers, or homes asked, on the map: click the map
 * at each place, then save. The owner and the helpers get the same one
 * (app/lib/searchPins.js says what is kept and who sees it).
 */
import { useState } from 'react';
import { FIELD, Label, Line, Main, Panel, Quiet, Title, Wrong } from './ui';

const WORDS = {
  FLYERS: { label: 'Flyers', title: 'Where did you put them up?', one: 'flyer', more: 'flyers' },
  DOORS: { label: 'Door to door', title: 'Which homes did you ask at?', one: 'home', more: 'homes' },
};

/** The tasks that end on the map, and what the button that finishes them says. */
export const MARK_WORDS = { FLYERS: 'I put some up', DOORS: 'I asked some homes' };

/** "6 flyers", "1 home". */
export const placesWords = (kind, n) => `${n} ${n === 1 ? WORDS[kind].one : WORDS[kind].more}`;

export default function MarkPlaces({ kind, marks, asksName = false, className = '', onSave, onCancel }) {
  const words = WORDS[kind];
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const save = async () => {
    setBusy(true);
    setWrong('');
    const out = await onSave({ kind, places: marks, name: name.trim() });
    if (out?.error) {
      setBusy(false);
      setWrong(out.error);
    }
  };
  return (
    <Panel className={className} aria-label={words.title}>
      <Label live>{words.label}</Label>
      <Title>{words.title}</Title>
      <Line>{marks.length ? 'Click a yellow mark to take it off.' : 'Click the map at each place.'}</Line>
      {asksName ? (
        <label className="mt-4 block text-[13px] font-bold text-midnight-300">
          Your first name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" className={`${FIELD} h-[46px]`} />
        </label>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Main onClick={save} busy={busy} disabled={!marks.length}>
          {marks.length ? `Save ${placesWords(kind, marks.length)}` : 'Save'}
        </Main>
        <Quiet onClick={onCancel}>Back</Quiet>
      </div>
      <Wrong>{wrong}</Wrong>
    </Panel>
  );
}
