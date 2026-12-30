/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  agentRules: false,
  allowedDevOrigins: [process.env.RAILWAY_PUBLIC_DOMAIN].filter(Boolean),
  outputFileTracingIncludes: { "/**": ["./db/schema.sql"] },
  async rewrites() {
    const bucket = process.env.S3_BUCKET;
    return process.env.LOCAL_STORAGE_PROXY ? [{ source: `/${bucket}/:path*`, destination: `${process.env.S3_ENDPOINT}/${bucket}/:path*` }] : [];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ],
    }];
  },
};
