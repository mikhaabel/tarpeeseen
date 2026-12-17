"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartHandshake, MapPin, ClipboardList, Building2 } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Tarvelista", icon: ClipboardList },
  { href: "/kartta", label: "Kartta & Toimipisteet", icon: MapPin },
  { href: "/hallinta", label: "Järjestön hallinta", icon: Building2 },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Tarpeeseen
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                Espoo-pilotti
              </span>
            </div>
            <p className="hidden text-xs text-slate-500 sm:block">
              Järjestöjen ajantasainen tarvelista
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-emerald-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">{item.label}</span>
                <span className="md:hidden">
                  {item.href === "/"
                    ? "Tarpeet"
                    : item.href === "/kartta"
                    ? "Kartta"
                    : "Hallinta"}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
