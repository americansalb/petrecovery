/**
 * /check-in/[token] - the page behind "Is <Pet> still missing?", the link in
 * the day 14 and day 28 messages (app/lib/cascade/followups.js).
 *
 * Private: the token in the path answers for one owner's search, so the
 * page is never indexed and its link does not unfurl the pet
 * (__tests__/link-previews.test.js, KNOWN_PRIVATE).
 */
import CheckIn from './CheckIn';

export const metadata = {
  title: 'Is your pet still missing?',
  robots: { index: false, follow: false },
};

export default async function CheckInPage({ params }) {
  const { token } = await params;
  return <CheckIn token={token} />;
}
