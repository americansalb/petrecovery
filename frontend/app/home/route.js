import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { getBaseUrl } from '@/app/lib/config';

/**
 * GET /home - where the phone's Home tab goes.
 *
 * One tab has to serve everyone, because the tab bar is the same for every
 * person. Signed in, Home is your dashboard, as it always was. Signed out,
 * it is the homepage: the tab used to point straight at /dashboard, which
 * sent a signed-out person to the sign-in page. The same idea as /care,
 * which sends members on to /pets (app/care/CareGate.js).
 *
 * Nothing else changes: the logo still opens the homepage for everyone, and
 * a link to /dashboard itself still asks a signed-out person to sign in.
 */
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const base = getBaseUrl();
  let token = null;
  try {
    // The same cookie name the middleware reads (middleware.js).
    token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET, secureCookie: base.startsWith('https://') });
  } catch {
    token = null;
  }
  return NextResponse.redirect(`${base}${token ? '/dashboard' : '/'}`, 307);
}
