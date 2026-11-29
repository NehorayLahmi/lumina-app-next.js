import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // רק מקורות התמונות שבשימוש: Cloudinary (העלאות מהממשק) ו-Unsplash (נתוני ה-seed)
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
};

export default nextConfig;
