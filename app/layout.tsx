import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  // לא נטען מראש בכל דף (כולל דפי הנחיתה) — נטען רק כשבאמת משתמשים בו
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Lumina Leads",
  description: "מערכת ניהול לידים",
  applicationName: "Lumina Leads",
  appleWebApp: {
    capable: true,
    title: "Lumina Leads",
    statusBarStyle: "black-translucent",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#d7baff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="he"
      dir="rtl"
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} h-full antialiased`}
    >
      <head>
        <meta name="google-site-verification" content="evxt-_V13_uMX57EhuJlWKX1X7JukqDYNt-ndlnKXTQ" />
      </head>
      <body className="min-h-full flex flex-col text-gray-900">
        {children}
      </body>
    </html>
  );
}
