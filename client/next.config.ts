import type { NextConfig } from "next";

const apiUrl = (process.env.API_URL || (process.env.VERCEL ? "" : "http://localhost:4000")).trim().replace(/\/+$/, "");

if (!apiUrl) {
  throw new Error("Defina API_URL com o endereço da API no Render, por exemplo https://caderneta-api.onrender.com.");
}

const nextConfig: NextConfig = {
  transpilePackages: ["@caderneta/shared"],
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
