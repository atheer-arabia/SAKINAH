import type { Metadata } from "next";
import { Noto_Naskh_Arabic, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";
import "./dark-theme.css";
import { THEME_BOOT_SCRIPT } from "@/lib/preferences";
import { ThemeSync } from "@/components/theme";
import { BottomNav } from "@/components/bottom-nav";

// Arabic text is loaded with the app instead of relying on fonts installed on the device.
const notoSansArabic = Noto_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-arabic",
  display: "swap",
});
const notoNaskhArabic = Noto_Naskh_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-naskh",
  display: "swap",
});

export const metadata: Metadata = {
  title: "سَكِينَة | رفيق المسلم اليومي",
  description: "سكينة: منظومة إسلامية يومية متكاملة تجمع العبادة والتعلّم والطمأنينة وأعمال الخير.",
  applicationName: "سَكِينَة",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-icon.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "سكينة",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`${notoSansArabic.variable} ${notoNaskhArabic.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen pb-24 antialiased">
        <ThemeSync />
        {children}
        <BottomNav />
      </body>
    </html>
  );
}
