import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_PUBLIC_CARDANO_NETWORK === "mainnet" ? {
    // Next 15's app loader requires multiple extensions to resolve dotted page suffixes.
    pageExtensions: ["preview.tsx", "preview.jsx"],
    typescript: { tsconfigPath: "tsconfig.preview.json" },
  } : {}),
  // Keep verification builds separate from a concurrently running dev server.
  distDir: process.env.CSWAP_NEXT_DIST_DIR || ".next",
  // Keep CML beside its WASM file when the server decodes confirmed mints.
  serverExternalPackages: ["@anastasia-labs/cardano-multiplatform-lib-nodejs", "@emurgo/cardano-message-signing-nodejs", "@lucid-evolution/sign_data"],
  outputFileTracingIncludes: {
    "/api/asset-files/upload": ["./node_modules/@emurgo/cardano-message-signing-nodejs/cardano_message_signing_bg.wasm"],
  },
  // Lucid's browser packages ship WebAssembly modules. Amplify's supported
  // Next.js 15 builder uses webpack, where WASM must be enabled explicitly.
  webpack(config) {
    config.experiments = { ...config.experiments, asyncWebAssembly: true };
    config.output.environment = { ...config.output.environment, asyncFunction: true };
    return config;
  },
};

export default nextConfig;
