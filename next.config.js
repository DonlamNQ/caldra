/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['geist'],

  // Police Geist des rapports PDF (lue sur disque par lib/pdf/WeeklyReport.tsx) :
  // à embarquer dans les fonctions qui génèrent un rapport.
  outputFileTracingIncludes: {
    '/api/report/weekly': ['./lib/pdf/fonts/**/*'],
    '/api/cron/weekly-report': ['./lib/pdf/fonts/**/*'],
    '/api/cron/monthly-report': ['./lib/pdf/fonts/**/*'],
  },

  // Adresses courtes en français (liens partagés, saisie directe). Traitées avant
  // le middleware : elles restent accessibles sans compte.
  async redirects() {
    return [
      { source: '/tarifs', destination: '/pricing', permanent: true },
      { source: '/prix', destination: '/pricing', permanent: true },
      { source: '/contact', destination: '/support', permanent: true },
      { source: '/aide', destination: '/support', permanent: true },
    ]
  },

  async headers() {
    // 'unsafe-eval' seulement en développement (rechargement à chaud de React).
    const dev = process.env.NODE_ENV !== 'production'
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "worker-src 'self'",
      "manifest-src 'self'",
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
      "frame-ancestors 'none'",
      ...(dev ? [] : ['upgrade-insecure-requests']),
    ].join('; ')

    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options',           value: 'DENY' },
          { key: 'X-Content-Type-Options',     value: 'nosniff' },
          { key: 'Referrer-Policy',            value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy',         value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
          { key: 'X-DNS-Prefetch-Control',     value: 'on' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
      {
        // Réponses d'API : jamais mises en cache par un proxy ou le navigateur.
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store, max-age=0' }],
      },
    ]
  },
}

module.exports = nextConfig
