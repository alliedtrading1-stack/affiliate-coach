import type { NextConfig } from 'next';
const config: NextConfig = { serverExternalPackages: ['pg'], headers: async () => [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'X-Frame-Options', value: 'DENY' }] }] };
export default config;
