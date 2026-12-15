"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme";

// كل الأقسام الأخرى تُعرض هنا، بما فيها أعمال الخير.
const sections = [
  { href: "/deeds", title: "أعمال الخير", detail: "بر الوالدين وصلة الرحم والصدقة وأعمال يومية أخرى." },
  { href: "/tasbeeh", title: "المسبحة", detail: "عداد بالنقر والتراجع، والعدّ الصوتي للاستغفار (تجريبي)." },
  { href: "/backup", title: "النسخ الاحتياطي", detail: "تصدير بياناتك المحلية واستيرادها." },
];

export default function MorePage() {
  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 pb-28 text-[#1d3027]">
      <div className="mb-3 flex justify-end">
        <ThemeToggle />
      </div>
      <header className="mb-7">
        <p className="text-sm font-medium text-[#7c6433]">سَكِينَة</p>
        <h1 className="mt-2 text-3xl font-bold">المزيد</h1>
      </header>
      <ul className="space-y-3">
        {sections.map((section) => (
          <li key={section.href}>
            <Link href={section.href} className="water-card flex flex-col gap-1 rounded-3xl p-5">
              <span className="font-bold text-[#174c38]">{section.title}</span>
              <span className="text-xs leading-6 text-[#5d6b61]">{section.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
