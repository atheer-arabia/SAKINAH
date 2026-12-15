"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "يومي" },
  { href: "/prayer", label: "الصلاة" },
  { href: "/worship", label: "الأذكار" },
  { href: "/journey", label: "رحلتي" },
  { href: "/more", label: "المزيد" },
];

// الشريط السفلي للتنقل بين الأقسام الخمسة. يعرض الحالة النشطة بـaria-current.
export function BottomNav() {
  const pathname = usePathname() ?? "/";
  const moreRoutes = ["/deeds", "/tasbeeh", "/backup"];
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/more" && moreRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`))) return true;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav aria-label="التنقل الرئيسي" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
      <ul className="water-card mx-auto flex max-w-md items-stretch justify-between rounded-2xl p-1.5">
        {tabs.map((tab) => {
          const active = isActive(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center rounded-xl px-2 py-2 text-xs font-semibold transition ${active ? "bg-[#174c38] text-white" : "text-[#4d6456]"}`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
