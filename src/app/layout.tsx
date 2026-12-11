import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "سَكِينَة | رفيق المسلم اليومي",
  description: "سكينة: رفيق المسلم اليومي للقرآن والعبادات والعلم الشرعي.",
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
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
