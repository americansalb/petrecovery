'use client';

/**
 * FlyerPreview - the printed flyer, small, from the answers so far. It is
 * not a drawing of the flyer: it asks the same two files the printer does
 * for the words and for where each goes (cascade/render/flyers/facts.js and
 * sheets.js), so what an owner is shown is what comes out of the printer,
 * the same line breaks and sizes included. The photo and the code are the
 * two things it stands in for: a photo not yet added is a place for one,
 * and the code is made once the report is posted.
 *
 * With no width it fills its container.
 */

import { SPECIES_ICONS } from './wizardTheme';
import { flyerFacts } from '@/app/lib/cascade/render/flyers/facts';
import { layout, SHEETS, NAVY } from '@/app/lib/cascade/render/flyers/sheets';
import { posterFont } from '@/app/lib/posterFont';

export function formatPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 11 && d[0] === '1') return `(${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  return phone || '';
}

const { w: W, h: H } = SHEETS.letter;

/** A picture of a code, not a code: three corners and a scatter. The real one is made when the report is posted. */
const CODE = (() => {
  const n = 21;
  const corner = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].find(([cx, cy]) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7);
  let d = '';
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const c = corner(x, y);
      const ring = c ? Math.max(Math.abs(x - c[0] - 3), Math.abs(y - c[1] - 3)) : -1;
      if (c ? ring !== 2 : (x * 7 + y * 13 + x * y) % 3 === 0) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { n, d };
})();

/** What the sheet would say, from the form's answers. */
export function previewFacts({ variant = 'lost', species, petName, breed, phone, email, link, report = {}, placeLabel = '' }) {
  const facts = flyerFacts(
    {
      reportType: variant === 'found' ? 'FOUND' : 'LOST',
      petSpecies: String(species || 'OTHER').toUpperCase(),
      petName: (petName || '').trim(),
      petBreed: breed,
      ownerPhone: phone,
      ownerEmail: email,
      ...report,
    },
    { placeLabel, photo: true, qr: true }
  );
  return { ...facts, link: link || 'reunitepets.org' };
}

export default function FlyerPreview({
  variant = 'lost',
  species,
  petName,
  breed,
  photoUrl,
  phone,
  email,
  link,
  report, // the answers under the names a report keeps them by: petColor, petSize, details, lastSeenAddress, lastSeenAt, createdAt
  placeLabel, // the town, for a report that has only a point
  width, // px; omit to fill the container
  className = '',
}) {
  const f = previewFacts({ variant, species, petName, breed, phone, email, link, report, placeLabel });
  const s = layout('letter', f);
  const Icon = SPECIES_ICONS[f.word === 'pet' ? 'other' : f.word] || SPECIES_ICONS.other;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`block h-auto w-full rounded-md bg-white ${className}`}
      style={width ? { width } : undefined}
      role="img"
      aria-label={`${f.found ? 'Found' : 'Lost'} ${f.word} flyer${f.name ? ` for ${f.name}` : ''}`}
    >
      {s.boxes.map((b, i) => {
        if (b.kind === 'rect') return <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill={b.fill} />;
        if (b.kind === 'dash') return <line key={i} x1={b.x} y1={b.y} x2={b.x + b.w} y2={b.y + b.h} stroke="#94a3b8" strokeDasharray="4 3" />;
        if (b.kind === 'qr') return <path key={i} d={CODE.d} fill={NAVY} transform={`translate(${b.x} ${b.y}) scale(${b.w / CODE.n})`} />;
        if (b.kind === 'photo') {
          // The printer finds the pet in the photo (render/photo.js). A browser cannot, and in a tall photo the face
          // is near the top: cut from the foot, not from both ends, which took the head off.
          if (photoUrl) return <image key={i} href={photoUrl} x={b.x} y={b.y} width={b.w} height={b.h} preserveAspectRatio="xMidYMin slice" />;
          return (
            <g key={i} color="#64748b">
              <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#e2e8f0" />
              <Icon x={b.x + b.w / 2 - 50} y={b.y + b.h / 2 - 76} width={100} height={100} strokeWidth={1.5} aria-hidden="true" />
              <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 60} textAnchor="middle" fontSize="24" fontWeight="700" fill="#475569">
                The photo goes here
              </text>
            </g>
          );
        }
        if (b.kind !== 'text') return null;
        return (
          <text
            key={i}
            x={b.x}
            y={b.y}
            textAnchor={b.anchor}
            fontSize={b.size}
            fill={b.fill}
            fontWeight={b.face === 'Anton' ? 400 : b.bold ? 700 : 500}
            style={b.face === 'Anton' ? { fontFamily: posterFont.style.fontFamily } : undefined}
            transform={b.turn ? `rotate(-90 ${b.x} ${b.y})` : undefined}
          >
            {b.t}
          </text>
        );
      })}
    </svg>
  );
}
