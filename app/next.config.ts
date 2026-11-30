import type { NextConfig } from "next";

// MJ-11B: auth callbacks and cookie-based sessions require a Node/server runtime.
// Static export remains unchanged on the published demo branch.
const config: NextConfig = {
  devIndicators: false,
  basePath: "/reverseing",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default config;
