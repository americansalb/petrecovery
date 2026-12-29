/**
 * Next.js Middleware
 *
 * Handles request-level security including:
 * - Rate limiting
 * - CAPTCHA enforcement
 * - Security headers
 * - Request validation
 */

import { NextResponse } from 'next/server';
import { GAME_CSP_HOSTS, GAME_RATE_LIMITS, GAME_SHORT_PATHS, isGameHost } from '@/app/lib/geo/site';
import { clientAddress } from '@/app/lib/geo/clientAddress';
import { getToken } from 'next-auth/jwt';
import { SITE_URL } from '@/app/lib/brand';
import { getBaseUrl } from '@/app/lib/config';

// Hosts that serve this deployment but are not the pet site's address.
// petrecovery.onrender.com is Render's own name for the service, and it
// stays reachable however the real domains are set up.
const REDIRECT_TO_SITE_HOSTS = new Set([
  'petrecovery.org',
  'www.petrecovery.org',
  'petrecovery.onrender.com',
]);

// Simple in-memory rate limiter (use Redis in production)
const rateLimitMap = new Map();

/**
 * Rate limiter configuration
 * Routes not listed here use the default config
 */
const RATE_LIMIT_CONFIG = {
  // Strict: Auth endpoints
  '/api/auth/register': { windowMs: 60000, maxRequests: 5 },
  '/api/auth/login': { windowMs: 60000, maxRequests: 10 },
  '/api/mobile/auth/login': { windowMs: 60000, maxRequests: 10 },
  '/api/auth/forgot-password': { windowMs: 60000, maxRequests: 5 },
  '/api/contact': { windowMs: 60000, maxRequests: 5 },
  '/api/geocode': { windowMs: 60000, maxRequests: 10 },
  // The geo game's limits are the game's own (app/lib/geo/site.js), so
  // they leave with it. Spread rather than listed: order is preserved,
  // and /api/geocode above is a PET route that startsWith('/api/geo'),
  // so it has to stay above this block.
  ...GAME_RATE_LIMITS,
  // Higher than the other strict routes on purpose: letter-writing events
  // put a whole room of families behind one venue IP, and each lookup is
  // one cheap, un-stored Census call (see app/api/rasuwa/district).
  '/api/rasuwa/district': { windowMs: 60000, maxRequests: 60 },
  // Cheap and server-cached; a room of phones loading the sign page
  // must not 429 the signer counter.
  '/api/rasuwa/roster-count': { windowMs: 60000, maxRequests: 120 },
  // The upstream (Represent) allows 60/min from our one egress IP, so
  // the per-visitor cap stays low enough that a busy room cannot get
  // this server blocked for every Canadian at once.
  '/api/rasuwa/mp': { windowMs: 60000, maxRequests: 20 },
  // Anonymous finish-box counter. One completed wizard is one read plus
  // up to three writes, and a letter-writing event is a room of
  // families behind one venue IP; the limit must clear the room, not
  // just one person.
  '/api/rasuwa/tally': { windowMs: 60000, maxRequests: 120 },
  // One record per finished pass; a shared device at an event finishes
  // a handful of families an hour, not dozens a minute.
  '/api/rasuwa/letters': { windowMs: 60000, maxRequests: 10 },
  // Public correction requests: a family spots one or two mistakes,
  // not dozens a minute; the cap keeps a script from papering the
  // board while a real person never sees it.
  '/api/rasuwa/corrections': { windowMs: 60000, maxRequests: 5 },
  // Task force board. Order matters: startsWith takes the first match,
  // so join and board sit above the catch-all team entry. Join is the
  // code gate (the durable limiter in the route is the real guard;
  // this cap just keeps the noise down without locking out a venue of
  // families joining at once). The board is one polled read every few
  // seconds for everyone in the room, so it gets tally-class headroom.
  // The public chart: one cached read a minute per visitor.
  '/api/rasuwa/progress': { windowMs: 60000, maxRequests: 60 },
  '/api/rasuwa/team/join': { windowMs: 60000, maxRequests: 30 },
  '/api/rasuwa/team/board': { windowMs: 60000, maxRequests: 240 },
  '/api/rasuwa/team': { windowMs: 60000, maxRequests: 120 },
  '/api/admin/bulk': { windowMs: 60000, maxRequests: 5 },
  // Lenient: Frequently accessed endpoints
  '/api/dashboard': { windowMs: 60000, maxRequests: 30 },
  '/api/public/homepage': { windowMs: 60000, maxRequests: 60 },
  '/api/public/missions': { windowMs: 60000, maxRequests: 60 },
  '/api/missions': { windowMs: 60000, maxRequests: 120 },
  // The search screen polls the picture and the board for everyone in a
  // search party, who are often behind one address. Each route keeps its
  // own tighter limit (app/lib/rateLimit.js, SEARCH_READ).
  '/api/mission': { windowMs: 60000, maxRequests: 300 },
  // Default for other API routes
  default: { windowMs: 60000, maxRequests: 60 },
};

/**
 * Protected routes that require authentication
 */
const PROTECTED_ROUTES = [
  '/dashboard',
  '/settings',
  '/missions/new',
  '/missions/edit',
  '/rescue-forces/create',
  '/admin',
];

/**
 * Admin-only routes
 */
const ADMIN_ROUTES = [
  '/admin',
  '/api/admin',
];

/**
 * Routes that require CAPTCHA
 */
const CAPTCHA_ROUTES = [
  '/api/auth/register',
  '/api/missions',
  '/api/contact',
  '/api/reports',
  '/api/seen',
];

/**
 * Get client IP from request
 */
function getClientIp(request) {
  return clientAddress(request);
}

/**
 * Who, within one address, is making this request.
 *
 * Returns '' when the request carries no player identity, which is the
 * ordinary case and keeps the old address-only behaviour exactly.
 *
 * Only the first 32 characters are used, and only as a bucket name: a
 * forged value buys a separate bucket and nothing else, which is why
 * the address ceiling exists alongside it.
 */
function playerKey(request) {
  const token = request.headers.get('x-geo-player') || request.headers.get('x-geo-profile') || '';
  return token ? token.slice(0, 32) : '';
}

/**
 * How much more than one player's allowance a single address may spend
 * once buckets are split per player. Twelve is a full room; sixteen
 * leaves room for their guesses, reactions and the room list without
 * letting one address flood.
 */
const ADDRESS_CEILING_FACTOR = 16;

/**
 * Check rate limit
 */
function checkRateLimit(key, config) {
  const now = Date.now();
  const windowStart = now - config.windowMs;

  // Get existing entries for this key
  const entries = rateLimitMap.get(key) || [];

  // Filter to only entries within the window
  const recentEntries = entries.filter(time => time > windowStart);

  // Check if limit exceeded
  if (recentEntries.length >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: Math.ceil((recentEntries[0] + config.windowMs - now) / 1000),
    };
  }

  // Add current request
  recentEntries.push(now);
  rateLimitMap.set(key, recentEntries);

  // Cleanup old entries periodically
  if (Math.random() < 0.01) {
    cleanupRateLimitMap();
  }

  return {
    allowed: true,
    remaining: config.maxRequests - recentEntries.length,
    resetTime: Math.ceil(config.windowMs / 1000),
  };
}

/**
 * Cleanup old rate limit entries
 */
function cleanupRateLimitMap() {
  const now = Date.now();
  const maxWindow = 300000; // 5 minutes

  for (const [key, entries] of rateLimitMap.entries()) {
    const recent = entries.filter(time => now - time < maxWindow);
    if (recent.length === 0) {
      rateLimitMap.delete(key);
    } else {
      rateLimitMap.set(key, recent);
    }
  }
}

/**
 * Add security headers to response
 */
function addSecurityHeaders(response) {
  // Content Security Policy - relaxed for development
  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // The game's map hosts come from app/lib/geo/site.js so they leave
      // with it; nothing else on the pet site asks for them.
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.google.com https://www.gstatic.com https://www.googletagmanager.com ${GAME_CSP_HOSTS.script.join(' ')}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https: http:",
      `connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:* ${GAME_CSP_HOSTS.connect.join(' ')}`,
      // docs.google.com / script.google.com / *.googleusercontent.com:
      // the embedded family roster form on /rasuwa/form (Google Forms
      // and Apps Script web apps; script iframes serve from
      // googleusercontent)
      `frame-src 'self' https://www.google.com ${GAME_CSP_HOSTS.frame.join(' ')} https://docs.google.com https://script.google.com https://*.googleusercontent.com`,
      // blob: is a take just recorded on /geo/record, played back before it is kept.
      `media-src 'self' blob: ${GAME_CSP_HOSTS.media.join(' ')}`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "worker-src 'self' blob:",
    ].join('; ')
  );

  // Other security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // The microphone is this site's own to ask for (Voices recordings on
  // /geo/record, Mission Control's voice notes); `microphone=()` refused
  // it to every page before the browser could even ask the person.
  response.headers.set('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(self)');

  return response;
}

/**
 * Main middleware function
 */
export async function middleware(request) {
  const { pathname } = request.nextUrl;

  // One canonical domain. petrecovery.org and the Render hostname both
  // serve this same app, which splits SEO authority and sessions across
  // hosts; 301 every request to the brand domain, path and query intact.
  // The health check answers on any host, so Render's own probe is never
  // redirected.
  const host = (request.headers.get('host') || '').toLowerCase();
  if (REDIRECT_TO_SITE_HOSTS.has(host) && pathname !== '/api/health' && pathname !== '/_health') {
    return NextResponse.redirect(new URL(`${pathname}${request.nextUrl.search}`, SITE_URL), 301);
  }

  // The game's own site (docs/GEO.md, "Hosting on another domain"): a
  // build with NEXT_PUBLIC_SITE=geo, or a host listed in GEO_DOMAINS on
  // the shared deployment. Short paths redirect into /geo so the visible
  // pathname drives the chrome, and anything that is not the game goes
  // to the pet site. Redirects, not rewrites, for the same reason as the
  // rasuwa branch below.
  // The game's own domains (app/lib/geo/site.js, GAME_HOSTNAMES): built
  // in, plus GEO_DOMAINS. robots.txt and the sitemap ask the same list.
  const gameSite = process.env.NEXT_PUBLIC_SITE === 'geo' || isGameHost(host);
  if (gameSite) {
    const target = GAME_SHORT_PATHS[pathname] || (pathname.startsWith('/room/') ? `/geo${pathname}` : null);
    if (target) {
      const url = request.nextUrl.clone();
      const [targetPath, targetQuery] = target.split('?');
      url.pathname = targetPath;
      if (targetQuery) url.search = `?${targetQuery}`;
      return NextResponse.redirect(url, 302);
    }
    const isGame =
      pathname.startsWith('/geo') ||
      pathname.startsWith('/api/geo') ||
      pathname.startsWith('/api/auth') ||
      pathname.startsWith('/_next') ||
      pathname.startsWith('/static') ||
      /\.[a-z0-9]{2,5}$/i.test(pathname);
    if (!isGame) {
      // The pet site's built-in address. This read NEXT_PUBLIC_GEO_HOME_URL,
      // which is the game's own home: setting it would have sent every
      // non-game path on the game's domain back to the game's domain.
      return NextResponse.redirect(new URL(`${pathname}${request.nextUrl.search}`, SITE_URL), 302);
    }
  }

  // rescueourfamily.org is the families' own domain: browsers and link
  // scanners fetch /favicon.ico and /apple-touch-icon*.png directly at
  // the domain root, and those must never answer with pet-site branding.
  // The rasuwa pages set their own icon links; this covers the bare
  // requests. The matcher below deliberately does NOT exclude
  // favicon.ico so this branch can see it.
  if (host === 'rescueourfamily.org' || host === 'www.rescueourfamily.org') {
    if (pathname === '/favicon.ico') {
      return NextResponse.rewrite(new URL('/rasuwa/favicon.ico', request.url));
    }
    if (/^\/apple-touch-icon(-precomposed)?\.png$/.test(pathname)) {
      return NextResponse.rewrite(new URL('/rasuwa/apple-icon-180.png', request.url));
    }
    // The family domain shows the family pages and nothing else: any
    // pet-site route served under rescueourfamily.org would carry pet
    // chrome and the pet favicon. Assets, the rasuwa API, the tool's
    // aliases, and robots pass; every other path lands on the sign
    // page. (/ and /form are already redirected in next.config.js,
    // which runs before middleware.)
    const familyAllowed =
      pathname.startsWith('/rasuwa') ||
      pathname.startsWith('/api/rasuwa') ||
      pathname.startsWith('/_next') ||
      pathname === '/nepal' ||
      pathname === '/action' ||
      pathname === '/robots.txt';
    if (!familyAllowed) {
      const url = request.nextUrl.clone();
      url.pathname = '/rasuwa/form';
      url.search = '';
      return NextResponse.redirect(url, 307);
    }
  }

  const clientIp = getClientIp(request);

  // FAST PATH: Immediately reject obvious bot probes and invalid paths
  // This prevents wasting resources on WordPress scanners, PHP probes, etc.
  if (
    pathname.endsWith('.php') ||
    pathname.includes('wp-admin') ||
    pathname.includes('wp-content') ||
    pathname.includes('wp-includes') ||
    pathname.includes('.well-known/') ||
    pathname.includes('xmlrpc') ||
    pathname.includes('phpmyadmin') ||
    pathname.includes('mysql') ||
    pathname.includes('.env') ||
    pathname.includes('.git')
  ) {
    return new NextResponse(null, { status: 404 });
  }

  // Health check endpoint for deployment - respond immediately
  if (pathname === '/api/health' || pathname === '/_health') {
    return new NextResponse(JSON.stringify({ status: 'ok' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Skip middleware for static assets and files with common extensions
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/static') ||
    pathname.startsWith('/api/auth') || // Let NextAuth handle its own routes
    /\.(ico|png|jpg|jpeg|gif|svg|webp|css|js|woff|woff2|ttf|eot|map|json)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Check rate limits for API routes
  if (pathname.startsWith('/api')) {
    // Find matching rate limit config
    const configKey = Object.keys(RATE_LIMIT_CONFIG)
      .filter(key => key !== 'default')
      .find(key => pathname.startsWith(key));

    const config = RATE_LIMIT_CONFIG[configKey || 'default'];
    // Use specific route path for rate limit bucket, not shared "default"
    //
    // Keyed by address AND player, not address alone. A room polls its
    // state every 1.5 seconds while a game is on, which is 40 requests a
    // minute per person, against a 180 a minute bucket. Keyed on the
    // address only, that is four and a half people: five housemates,
    // five colleagues, or any five players behind one carrier NAT would
    // have seen the fifth room stop updating, in a game whose rooms hold
    // twelve.
    //
    // The player token is the room secret the client already sends, so
    // separating buckets by it costs nothing. It is CLIENT SUPPLIED, so
    // it cannot be the only key: somebody rotating fake tokens would
    // mint themselves unlimited buckets. Hence the second check below,
    // which keeps a ceiling on the address itself.
    // An unverified profile/seat header must not multiply mail/SMS attempts.
    // Multiplayer polling can still split its allowance between housemates.
    //
    // Only the game sends this header, so only the game's routes read it.
    // It used to be read on every /api route: on the pet site's own routes
    // (sign-in, reports, sightings) a made-up header bought sixteen times
    // the address's allowance and paid for nothing.
    const actor = pathname.startsWith('/api/geo/') && !pathname.startsWith('/api/geo/auth/') ? playerKey(request) : '';
    const rateLimitKey = `${clientIp}:${actor}:${configKey || pathname}`;

    const rateLimit = checkRateLimit(rateLimitKey, config);

    // The address ceiling, only where per-player keying widened things:
    // generous enough for a full room of co-located players and their
    // guesses, far below what a flood needs.
    if (rateLimit.allowed && actor) {
      const ceiling = checkRateLimit(`${clientIp}:__all:${configKey || pathname}`, {
        windowMs: config.windowMs,
        maxRequests: config.maxRequests * ADDRESS_CEILING_FACTOR,
      });
      if (!ceiling.allowed) rateLimit.allowed = false;
    }

    if (!rateLimit.allowed) {
      return new NextResponse(
        JSON.stringify({
          error: 'Too many requests',
          message: 'Please try again later',
          retryAfter: rateLimit.resetTime,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': rateLimit.resetTime.toString(),
            'X-RateLimit-Remaining': '0',
          },
        }
      );
    }
  }

  // Check authentication for protected routes
  const isProtectedRoute = PROTECTED_ROUTES.some(route => pathname.startsWith(route));
  const isAdminRoute = ADMIN_ROUTES.some(route => pathname.startsWith(route));

  if (isProtectedRoute || isAdminRoute) {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
      // The same cookie name auth.js tells NextAuth to use. Left to its
      // default, getToken guesses from NEXTAUTH_URL, which is no longer
      // what decides it.
      secureCookie: getBaseUrl().startsWith('https://'),
    });

    if (!token) {
      // Redirect to login
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Check admin access
    if (isAdminRoute && token.role !== 'ADMIN') {
      // A signed-in non-admin who follows an /admin link is a person, not
      // a script. Handing them a raw JSON body - which is what this did -
      // shows them {"error":"Forbidden"} as the entire page. Send API
      // callers the JSON they can parse, and send browsers somewhere with
      // a navbar on it.
      const wantsHtml = (request.headers.get('accept') || '').includes('text/html');

      if (wantsHtml && !pathname.startsWith('/api/')) {
        const deniedUrl = new URL('/dashboard', request.url);
        deniedUrl.searchParams.set('denied', 'admin');
        return NextResponse.redirect(deniedUrl);
      }

      return new NextResponse(
        JSON.stringify({ error: 'Forbidden', message: 'Admin access required' }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }

  // CAPTCHA on the routes that mint accounts and reports.
  //
  // This used to check only that an x-recaptcha-token header EXISTED. A
  // bot sending `x-recaptcha-token: x` sailed through, so the check
  // stopped nothing while reading, to anyone auditing the file, like a
  // defence. Now the token is actually verified with Google, and a bad
  // one is refused.
  //
  // Off unless REQUIRE_CAPTCHA=true, and instrumentation.js refuses to
  // boot production with that flag set but no keys - so this cannot be
  // switched on into a state where it rejects every real visitor.
  if (
    process.env.REQUIRE_CAPTCHA === 'true' &&
    request.method === 'POST' &&
    CAPTCHA_ROUTES.some(route => pathname.startsWith(route))
  ) {
    // Header only, never the body: reading the body here would consume
    // the stream the route handler needs.
    const captchaToken = request.headers.get('x-recaptcha-token');

    const captchaFailure = (message) => new NextResponse(
      JSON.stringify({
        error: 'CAPTCHA required',
        message,
        captchaRequired: true,
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
          'X-Captcha-Required': 'true',
        },
      }
    );

    if (!captchaToken) {
      return captchaFailure('Please complete the security verification');
    }

    const { verifyCaptchaV3 } = await import('@/app/lib/captcha');
    const forwardedFor = request.headers.get('x-forwarded-for');
    const remoteIp = forwardedFor ? forwardedFor.split(',')[0].trim() : null;
    const verdict = await verifyCaptchaV3(captchaToken, null, remoteIp);

    if (!verdict.success) {
      return captchaFailure(verdict.error || 'Security verification failed');
    }
  }

  // Continue with request and add security headers
  const response = NextResponse.next();
  return addSecurityHeaders(response);
}

/**
 * Matcher configuration
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - public folder
     * favicon.ico is NOT excluded: the rescueourfamily.org branch above
     * rewrites it per host, and the static-extension fast path passes
     * it through untouched everywhere else.
     */
    '/((?!_next/static|_next/image|public/).*)',
  ],
};
