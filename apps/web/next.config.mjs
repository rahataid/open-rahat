import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Stop `next dev` writing AGENTS.md; agent instructions are maintained by hand.
  agentRules: false,
  poweredByHeader: false,
  // sharp is not installed (LGPL, see ADR-002 request); keep optimisation off.
  images: { unoptimized: true },
  turbopack: { root: workspaceRoot },
};

export default nextConfig;
