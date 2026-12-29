import Link from 'next/link';

/**
 * The other report wizard, one tap from the first step.
 *
 * The Report button in the phone tab bar opens the lost-pet wizard
 * directly, so someone who had found a dog landed on "What kind of pet is
 * missing?" with no way across except closing the wizard.
 *
 * `to="seen"` is for someone who has started on a found pet and does not
 * have it: that post asks for no name or number (app/report/seen).
 */
const WAYS = {
  lost: { ask: 'Looking for your own pet? ', href: '/report/new', label: 'Report a lost pet' },
  found: { ask: 'Found someone else’s pet? ', href: '/report/found', label: 'Report a found pet' },
  seen: { ask: 'It got away? ', href: '/report/seen', label: 'Post where you saw it' },
};

export default function SwitchReportLink({ to }) {
  const way = WAYS[to] || WAYS.found;
  return (
    <p className="mt-6 text-center text-[15px] text-midnight-600">
      {way.ask}
      <Link
        href={way.href}
        className="font-semibold text-midnight-800 underline underline-offset-2 hover:text-midnight-950"
      >
        {way.label}
      </Link>
    </p>
  );
}
