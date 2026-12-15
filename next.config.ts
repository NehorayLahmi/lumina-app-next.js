import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // רק מקורות התמונות שבשימוש: Cloudinary (העלאות מהממשק) ו-Unsplash (נתוני ה-seed)
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
    // 75 = ברירת המחדל; 60 = תמונת הרקע של דף הנחיתה (מוצגת בשקיפות 22% — איכות נמוכה לא מורגשת וחוסכת משקל)
    qualities: [60, 75],
    // AVIF קטן משמעותית מ-WebP; דפדפנים ישנים יקבלו WebP
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
