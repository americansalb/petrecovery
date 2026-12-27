'use client';

/**
 * Signing in.
 *
 * One heading, one line saying what happens, and the form: an email,
 * then the code from it (components/SignInCard.js). It used to carry
 * two headings ("Sign in", then "Sign in, or start an account"), a
 * paragraph explaining accounts, and a player-name field for people who
 * did not have one, all above the one field that mattered (founder,
 * 2026-09-23: "Very unclear. Why not just have normal sign in
 * process?").
 *
 * `next` is read with useSearchParams rather than the searchParams prop:
 * this is a client page, and Next 15 hands a client page a promise
 * there. It silently returning undefined would land a signed-in player
 * on the profile page instead of the round they left, which is the
 * failure this whole return path exists to prevent.
 */

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import SignInCard from '../components/SignInCard';
import { PageHead } from '../components/earth/Sky';
import { safeReturnTo } from '@/app/lib/geo/authReturn';

function SignInForm() {
  const searchParams = useSearchParams();
  const next = safeReturnTo(searchParams.get('next'));
  return <SignInCard requireName returnTo={next} continueTo={next} />;
}

export default function GeoSignInPage() {
  return (
    <main>
      <PageHead
        className="pe-pagehead--narrow"
        title="Sign up or sign in"
        lead="One step for both. Your account keeps your scores, rating and badges on every device."
        before={(
          <Link href="/geo" className="ui-btn ui-btn--ghost ui-btn--sm -ml-3 mb-2">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Link>
        )}
      />
      <div className="ui-page ui-page--narrow">
      <div className="ui-card p-5 sm:p-6">
        {/* useSearchParams needs a boundary or the whole route opts out
            of static rendering at build time. */}
        <Suspense fallback={<SignInCard requireName returnTo="/geo/me" continueTo="/geo/me" />}>
          <SignInForm />
        </Suspense>
      </div>
      </div>
    </main>
  );
}
