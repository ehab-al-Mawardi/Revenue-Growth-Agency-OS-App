import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // App Router i18n is handled via [locale] route group, no next.config i18n needed
};

export default nextConfig;
