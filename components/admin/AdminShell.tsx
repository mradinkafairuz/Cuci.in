"use client";

import { useState } from "react";
import {
  ClipboardList,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  RefreshCw,
  Users,
  WashingMachine,
  Wrench,
  X,
} from "@/lib/icons";
import { BrandLogo } from "@/components/admin/shared/BrandLogo";

export type AdminTab = "overview" | "orders" | "services" | "members" | "operations";

const NAV_ITEMS: { id: AdminTab; label: string; shortLabel: string; Icon: React.ElementType }[] = [
  { id: "overview", label: "Ringkasan", shortLabel: "Ringkasan", Icon: LayoutDashboard },
  { id: "orders", label: "Pesanan", shortLabel: "Pesanan", Icon: ClipboardList },
  { id: "services", label: "Layanan & Harga", shortLabel: "Layanan", Icon: WashingMachine },
  { id: "members", label: "Membership", shortLabel: "Member", Icon: Users },
  { id: "operations", label: "Pengaturan", shortLabel: "Atur", Icon: Wrench },
];

const TAB_TITLES: Record<AdminTab, string> = {
  overview: "Ringkasan Bisnis",
  orders: "Manajemen Pesanan",
  services: "Layanan & Harga",
  members: "Membership",
  operations: "Pengaturan Operasional",
};

type AdminShellProps = {
  children: React.ReactNode;
  tab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  email: string;
  isAcceptingOrders: boolean;
  onRefresh: () => void;
  refreshing?: boolean;
  onLogout: () => void;
  dirty?: boolean;
  onSave?: () => void;
  onDiscard?: () => void;
  savingConfig?: boolean;
  draftNotice?: string;
};

export function AdminShell({
  children,
  tab,
  onTabChange,
  email,
  isAcceptingOrders,
  onRefresh,
  refreshing = false,
  onLogout,
  dirty = false,
  onSave,
  onDiscard,
  savingConfig = false,
  draftNotice,
}: AdminShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-all duration-200 lg:flex ${
          sidebarCollapsed ? "w-[68px]" : "w-60"
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-[#E2E8F0] px-4 ${
            sidebarCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          <BrandLogo role="ADMIN" collapsed={sidebarCollapsed} />
        </div>

        <nav className="flex-1 space-y-1 px-2.5 py-4" aria-label="Menu utama admin">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                title={sidebarCollapsed ? label : undefined}
                className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-150 ${
                  active
                    ? "bg-brand-500/10 font-semibold text-brand-700"
                    : "font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
              >
                <Icon size={18} weight={active ? "bold" : "regular"} aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-2.5">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className={`flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 ${
              sidebarCollapsed ? "justify-center px-0" : ""
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              className={`shrink-0 transition-transform duration-200 ${sidebarCollapsed ? "rotate-180" : ""}`}
              aria-hidden="true"
            >
              <path
                d="M10 3L5 8l5 5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {!sidebarCollapsed && <span>Ciutkan Sidebar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/40" />
          <aside
            className="relative flex h-full w-64 flex-col bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-4">
              <BrandLogo role="ADMIN" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-2.5 py-4">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onTabChange(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                      active
                        ? "bg-brand-500/10 font-semibold text-brand-700"
                        : "font-medium text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon size={18} weight={active ? "bold" : "regular"} />
                    {label}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#E2E8F0] p-3">
              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut size={16} />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#E2E8F0] text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path
                  d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                  {TAB_TITLES[tab]}
                </h1>
                <span
                  className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold sm:inline-flex ${
                    isAcceptingOrders
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      isAcceptingOrders ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  {isAcceptingOrders ? "Buka · Menerima Pesanan" : "Penerimaan Dijeda"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Muat ulang data"
              aria-label="Muat ulang data"
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-label="Menu profil admin"
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">
                  {(email || "A").charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[150px] truncate text-xs text-slate-600 md:block">
                  {email}
                </span>
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-1.5 w-56 rounded-xl border border-[#E2E8F0] bg-white shadow-lg">
                    <div className="border-b border-[#E2E8F0] px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                        Admin
                      </p>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-800">{email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut size={15} />
                      Keluar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className={`flex-1 px-4 py-6 sm:px-6 ${dirty ? "pb-36 lg:pb-24" : "pb-24 lg:pb-8"}`}>
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah admin"
        className="fixed right-0 bottom-0 left-0 z-30 flex border-t border-[#E2E8F0] bg-white lg:hidden"
      >
        {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? "text-brand-700" : "text-slate-500"
              }`}
            >
              <Icon size={18} weight={active ? "bold" : "regular"} aria-hidden="true" />
              <span className="leading-none">{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Sticky Floating Save Bar */}
      {dirty && onSave && onDiscard && (
        <div className="fixed right-4 bottom-16 left-4 z-40 lg:right-6 lg:bottom-5 lg:left-auto lg:min-w-[460px]">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">Perubahan belum disimpan</p>
              <p className="truncate text-xs text-slate-500">
                {draftNotice || "Simpan untuk menerapkan perubahan konfigurasi."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingConfig}
                onClick={onDiscard}
                className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingConfig}
                onClick={onSave}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-60"
              >
                {savingConfig && <LoaderCircle size={15} className="animate-spin" />}
                {savingConfig ? "Menyimpan…" : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
