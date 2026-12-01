import type { NextConfig } from "next";

// `STATIC_EXPORT=1 pnpm build` writes plain HTML/CSS/JS to ./out for hosts that can't
// run Node.js (e.g. shared hosting): just upload the folder. See deployment.txt.
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(staticExport && {
    output: "export",
    // The image optimiser needs a running server; serve images as they are instead.
    images: { unoptimized: true },
    // example.com/faq/ -> faq/index.html, which every static web server finds without rewrite rules.
    trailingSlash: true,
  }),
  // Both are server-rendering features that Next.js refuses in export mode
  // ("PPR cannot be enabled in export mode"). The site is fully static and doesn't use them.
  cacheComponents: !staticExport,
  partialPrefetching: !staticExport,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
