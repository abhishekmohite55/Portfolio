/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The server routes read config.yaml at run time; make sure Vercel ships it with them.
  outputFileTracingIncludes: { '/api/contact': ['./config.yaml'], '/resume.pdf': ['./config.yaml'] },
  headers: async () => [{
    source: '/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }, // no other site may show this one in a frame
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ],
  }],
};
export default nextConfig;
