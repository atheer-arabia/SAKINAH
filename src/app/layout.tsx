import type { Metadata } from "next";
import "./globals.css";
import "./dark-theme.css";
import { THEME_BOOT_SCRIPT } from "@/lib/preferences";
import { ThemeSync } from "@/components/theme";

export const metadata: Metadata = {
  title: "سَكِينَة | رفيق المسلم اليومي",
  description: "سكينة: رفيق المسلم اليومي للأذكار والأدعية وتنظيم الصلاة.",
  applicationName: "سَكِينَة",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "سكينة",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
