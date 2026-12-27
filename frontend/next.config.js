/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',

  experimental: {
    // Next 15 otherwise eagerly executes every server route and bundled module.
    // This shared app's large datasets exhaust the 256 MiB production heap
    // before traffic arrives. Load routes on demand, as Next 14 did.
    // scripts/production-memory-smoke.js verifies the built server at that cap.
    preloadEntriesOnStart: false,
    // `next build` prerenders the static pages in one worker per CPU it can
    // see, and each worker is a whole copy of the server (the city tables
    // included) allowed the full NODE_OPTIONS heap. On this app that is
    // about 600 MB a worker, 5.3 GB in all on four cores. A Render build
    // machine reports the host's cores, not the container's share, so the
    // build spawned dozens of workers and ran out of memory at "Generating
    // static pages" (deploy of f44f4e9, 2026-11-05). Two workers prerender
    // 242 pages in well under a minute and fit anywhere.
    cpus: 2,
  },

  // Build optimizations for memory and speed
  productionBrowserSourceMaps: false,

  // ESLint does not run inside `next build`: CI's "Lint & Type Check" job
  // lints every push and PR (`next lint --max-warnings`). In the build it
  // only added memory and time. The build's type check and lint sat just
  // under Node's default ~2 GB heap and went over it on Render: every deploy
  // after #364 died at "Checking validity of types" with "JavaScript heap
  // out of memory", and giving next build a 4 GB heap (#366) changed nothing,
  // because Render's build machine does not have it to give. Reproduced
  // 2026-11-05: `next build` under a 2 GB heap dies at exactly that step;
  // without it the same build fits. So neither lint nor the type check runs
  // in the build. CI runs both on every push and pull request (Lint & Type
  // Check: `next lint` and `tsc --noEmit`), which is where a type error is
  // caught; the build only compiles and generates pages.
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },

  // Ensure static files needed at runtime are copied to standalone output
  // Keep the pure-JS render stack (react-pdf) and the resvg native addon out
  // of the webpack server bundle — require()'d from node_modules at runtime.
  serverExternalPackages: ['@react-pdf/renderer', '@resvg/resvg-js', 'satori', 'yoga-wasm-web'],
  outputFileTracingIncludes: {
    '/*': ['./app/lib/uscities.full.json'],
    // Ensure the vendored flyer/social fonts ship with a standalone
    // build. Both sets are read with readFileSync from process.cwd()
    // at import, and a standalone build copies only what is traced:
    // without the game's line here every Probably Earth share preview
    // fell back to the site logo in the Docker deploy, because the
    // font module threw ENOENT and the OG route's catch swallowed it.
    // __tests__/geo/standalone-assets.test.js keeps this honest.
    // The flyers' paper grain (render/textures) is read the same way.
    '/api/**': ['./app/lib/cascade/render/fonts/**', './app/lib/cascade/render/textures/**', './app/lib/geo/server/fonts/**'],
  },
  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },

  // Compression
  compress: true,

  // Production optimizations
  poweredByHeader: false,
  generateEtags: true,

  // HTTP Headers for security and caching
  async headers() {
    return [
      {
        // Service workers must always revalidate: a long-cached worker
        // can keep serving a deleted deploy's assets for days
        source: '/:sw(sw|sw-push).js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
      {
        // Static assets - long cache
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            // Development chunks keep their filenames across edits. Caching them
            // pairs fresh server HTML with stale client UI after a reload.
            value: process.env.NODE_ENV === 'development' ? 'no-store' : 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Images - 1 week cache
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800, stale-while-revalidate=86400',
          },
        ],
      },
      {
        // The game's Earth and the sky behind it: megabytes of pictures that
        // do not change. A new one is a new file name.
        source: '/geo/:what(earth|sky)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=604800',
          },
        ],
      },
      {
        // API responses - short cache with revalidation
        source: '/api/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        // The owner's link answers with the cookie that runs a search. Nothing keeps that answer. It is listed
        // after the rule above because the last rule to name a header is the one sent, and a route's own
        // Cache-Control does not survive that rule.
        source: '/api/mission/:missionId/own',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store',
          },
        ],
      },
      {
        // Security headers for all routes
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            // microphone=(self): Voices recordings and voice notes ask for it (middleware.js).
            value: 'camera=(), microphone=(self), geolocation=(self)',
          },
          {
            // Allow Apple Maps to render PlaceDetail, and the Google
            // roster form (Forms or Apps Script; the script iframe
            // serves from *.googleusercontent.com) on /rasuwa/form
            key: 'Content-Security-Policy',
            value: "frame-src 'self' https://*.apple.com https://*.apple-mapkit.com https://maps.apple.com https://docs.google.com https://script.google.com https://*.googleusercontent.com; frame-ancestors 'self'",
          },
        ],
      },
    ];
  },

  // Rewrites for CDN and optimization
  async rewrites() {
    return {
      beforeFiles: [
        // Serve sitemap from API
        {
          source: '/sitemap.xml',
          destination: '/api/sitemap',
        },
        // Serve robots.txt from API
        {
          source: '/robots.txt',
          destination: '/api/robots',
        },
        // Old API paths from before the Rescue Forces rename keep working
        // transparently (rewrites preserve method + body for mobile builds)
        {
          source: '/api/rescue-squads/:path*',
          destination: '/api/rescue-forces/:path*',
        },
        {
          source: '/api/admin/rescue-squads/:path*',
          destination: '/api/admin/rescue-forces/:path*',
        },
      ],
    };
  },

  // Redirects
  async redirects() {
    return [
      // /missions/new never existed; the real wizard lives at /report/new
      {
        source: '/report',
        destination: '/report/new',
        permanent: true,
      },
      // The Sarama story lives on one page now; the old purple standalone
      // promised UI (tip pop-ups, a Mission Command Center) that no longer
      // exists, so the page was folded into /about.
      {
        source: '/about-sarama',
        destination: '/about',
        permanent: true,
      },
      // One add-a-pet wizard: the guest-first Health Book flow at /care/start
      // absorbed the old members-only 9-step wizard.
      {
        source: '/pets/new',
        destination: '/care/start',
        permanent: true,
      },
      // One shelter onboarding flow: the guest-first wizard at
      // /shelter/start absorbed the old members-only request form.
      {
        source: '/shelter/request',
        destination: '/shelter/start',
        permanent: false,
      },
      // /terms duplicated /legal/terms; one canonical page
      {
        source: '/terms',
        destination: '/legal/terms',
        permanent: true,
      },
      // The browse surface is one page now. Exact paths only:
      // /missions/[missionNumber] subroutes keep redirecting into
      // mission control and must not be caught here.
      {
        source: '/missions',
        destination: '/lost-and-found',
        permanent: true,
      },
      {
        source: '/database',
        destination: '/lost-and-found',
        permanent: true,
      },
      // Easy-to-say aliases for the Rasuwa flood letter tool, shared by
      // phone and word of mouth (/action is the path printed on
      // rescueourfamily.org materials; it works on every host)
      {
        source: '/nepal',
        destination: '/rasuwa',
        permanent: false,
      },
      {
        source: '/action',
        destination: '/rasuwa',
        permanent: false,
      },
      // The generated letters print rescueourfamily.org/letter as the
      // stable address of the live families' letter; it works on every
      // host.
      {
        source: '/letter',
        destination: '/rasuwa/letter',
        permanent: false,
      },
      // The family task force board's short address, shared in the
      // group chats; it works on every host.
      {
        source: '/team',
        destination: '/rasuwa/team',
        permanent: false,
      },
      // The public progress chart's short address; without this,
      // rescueourfamily.org/progress fell into the family domain's
      // catch-all and landed on the form.
      {
        source: '/progress',
        destination: '/rasuwa/progress',
        permanent: false,
      },
      // rescueourfamily.org is the families' own domain: its root and
      // /form land on the sign page. REDIRECTS, not rewrites: the
      // global chrome hides by the browser-visible pathname
      // (navChrome.js reads usePathname), so the visible path must be
      // the real /rasuwa one or the pet-site navbar hydrates around
      // the form. Takes effect when the domain is attached to this
      // deployment.
      {
        source: '/',
        has: [{ type: 'host', value: 'rescueourfamily.org' }],
        destination: '/rasuwa/form',
        permanent: false,
      },
      {
        source: '/',
        has: [{ type: 'host', value: 'www.rescueourfamily.org' }],
        destination: '/rasuwa/form',
        permanent: false,
      },
      {
        source: '/form',
        has: [{ type: 'host', value: 'rescueourfamily.org' }],
        destination: '/rasuwa/form',
        permanent: false,
      },
      {
        source: '/form',
        has: [{ type: 'host', value: 'www.rescueourfamily.org' }],
        destination: '/rasuwa/form',
        permanent: false,
      },
      // The legacy communities section predates Rescue Forces, which ARE
      // the communities now
      {
        source: '/communities',
        destination: '/rescue-forces',
        permanent: true,
      },
      {
        source: '/communities/:path*',
        destination: '/rescue-forces',
        permanent: true,
      },
      // The search page became the Rescue Forces page itself. The query
      // string (?q=Austin, TX) carries over, and the page runs it.
      {
        source: '/rescue-forces/search',
        destination: '/rescue-forces',
        permanent: true,
      },
      // A force's Updates page became the Discussion tab of its page.
      {
        source: '/rescue-forces/:id/updates',
        destination: '/rescue-forces/:id/discussion',
        permanent: true,
      },
      // "Rescue Squad" is PawBoost's trademark; the brand here is Rescue
      // Forces. Every old link keeps working.
      {
        source: '/rescue-squads',
        destination: '/rescue-forces',
        permanent: true,
      },
      {
        source: '/rescue-squads/:path*',
        destination: '/rescue-forces/:path*',
        permanent: true,
      },
      {
        source: '/admin/rescue-squads/:path*',
        destination: '/admin/rescue-forces/:path*',
        permanent: true,
      },
    ];
  },

  // Webpack optimization
  webpack: (config, { isServer }) => {
    // Optimize bundle size
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }

    // Keep the cascade render stack out of the webpack bundle on the server so
    // it's require()'d from node_modules at runtime. @resvg/resvg-js ships a
    // native .node addon webpack can't parse; react-pdf/satori/yoga are heavy
    // and pure-JS but don't need bundling. serverComponentsExternalPackages
    // covers RSC but not always route handlers in dev, so pin externals too.
    if (isServer) {
      const externalize = ['@react-pdf/renderer', '@resvg/resvg-js', 'satori', 'yoga-wasm-web'];
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean)),
        ({ request }, cb) =>
          externalize.some((p) => request === p || request.startsWith(`${p}/`))
            ? cb(null, `commonjs ${request}`)
            : cb(),
      ];
    }

    // Memory optimizations for large builds
    config.optimization = {
      ...config.optimization,
      moduleIds: 'deterministic',
      // Reduce memory usage during build
      splitChunks: {
        ...config.optimization.splitChunks,
        cacheGroups: {
          default: false,
          vendors: false,
        },
      },
    };

    return config;
  },
};

module.exports = nextConfig;
