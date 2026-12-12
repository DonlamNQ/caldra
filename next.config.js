/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['geist'],

  // Police Geist des rapports PDF (lue sur disque par lib/pdf/WeeklyReport.tsx) :
  // à embarquer dans les fonctions qui génèrent un rapport.
  experimental: {
    outputFileTracingIncludes: {
      '/api/report/weekly': ['./lib/pdf/fonts/**/*'],
      '/api/cron/weekly-report': ['./lib/pdf/fonts/**/*'],
      '/api/cron/monthly-report': ['./lib/pdf/fonts/**/*'],
    },
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options',           value: 'DENY' },
          { key: 'X-Content-Type-Options',     value: 'nosniff' },
          { key: 'Referrer-Policy',            value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy',         value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'X-DNS-Prefetch-Control',     value: 'on' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "img-src 'self' data: blob:",
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.anthropic.com",
              "worker-src 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ]
  },
}

module.exports = nextConfig
