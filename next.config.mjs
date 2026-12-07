/** @type {import("next").NextConfig} */
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:4000";
const year = "public, max-age=31536000, immutable";
const month = "public, max-age=2592000, stale-while-revalidate=86400";

const nextConfig = {
  reactStrictMode: true,
  // The browser talks to the NestJS backend through this site's /api/* (same origin: secure cookies, no CORS).
  // Files in app/api/ (e.g. /api/revalidate) are matched first.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND}/api/:path*` }];
  },
  async headers() {
    return [
      { source: "/po/:path*", headers: [{ key: "Cache-Control", value: month }] },
      { source: "/comp/:path*", headers: [{ key: "Cache-Control", value: month }] },
      { source: "/p/:path*", headers: [{ key: "Cache-Control", value: month }] },
      { source: "/hd/:path*", headers: [{ key: "Cache-Control", value: month }] },
      { source: "/pi/:path*", headers: [{ key: "Cache-Control", value: month }] },
    ];
  },
};
export default nextConfig;
