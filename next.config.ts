import type { NextConfig } from 'next'

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
]

const nextConfig: NextConfig = {
  // The container build asks for a server that carries only what it needs.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // Nothing goes through the image optimiser, so the container drops it.
  poweredByHeader: false,
  images: { unoptimized: true },
  turbopack: {
    root: process.cwd(),
  },
  // Addresses that people shorten. Not permanent, because a browser never
  // forgets a permanent one.
  async redirects() {
    return [
      { source: '/legal', destination: '/legal/terms', permanent: false },
      { source: '/place', destination: '/', permanent: false },
    ]
  },
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }]
  },
}

export default nextConfig
