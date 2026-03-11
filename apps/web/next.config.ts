/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@myapp/ui",
    "@myapp/auth",
    "@myapp/api-client",
    "@myapp/shared-types",
    "@myapp/config",
  ],
};

export default nextConfig;
