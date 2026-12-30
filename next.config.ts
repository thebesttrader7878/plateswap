import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["ffmpeg-static", "pg", "bcryptjs", "@aws-sdk/client-s3"],
};

export default nextConfig;
