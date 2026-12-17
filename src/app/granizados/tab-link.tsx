"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function TabLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = href === "/granizados" ? pathname === href : pathname.startsWith(href);

  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      className={`min-h-[44px] rounded-full px-4 py-2.5 text-sm font-medium transition ${
        active
          ? "bg-wears-gold text-wears-black"
          : "text-wears-sand/80 hover:bg-white/10 hover:text-wears-cream"
      }`}
    >
      {children}
    </Link>
  );
}
