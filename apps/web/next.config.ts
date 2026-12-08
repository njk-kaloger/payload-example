import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // `@repo/payload` ships TypeScript source, so Next compiles it with the app.
  transpilePackages: ["@repo/payload"],
};

// `withPayload` externalises graphql, turns off server fast refresh (it breaks the
// admin's HMR) and quietens Payload's Sass warnings. No webpack block: Turbopack only.
export default withPayload(nextConfig);
