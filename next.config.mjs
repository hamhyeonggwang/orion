/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // three/examples/jsm 애드온(EffectComposer, UnrealBloomPass)을 트랜스파일
  transpilePackages: ["three"],
};

export default nextConfig;
