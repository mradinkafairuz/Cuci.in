"use client";

import Image from "next/image";

type BrandLogoProps = {
  role: "ADMIN" | "PETUGAS";
  collapsed?: boolean;
};

export function BrandLogo({ role, collapsed = false }: BrandLogoProps) {
  return (
    <div
      className={`flex items-center ${collapsed ? "justify-center" : "gap-2.5"} min-w-0`}
      title={collapsed ? `Cuci.in ${role}` : undefined}
    >
      <Image
        src="/images/icon.png"
        alt="Logo Cuci.in"
        width={32}
        height={32}
        priority
        className="size-8 shrink-0 object-contain"
      />
      {!collapsed && (
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-base font-extrabold leading-none tracking-tight text-slate-900">
            Cuci.in
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-md border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-700">
            {role}
          </span>
        </div>
      )}
    </div>
  );
}
