"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoaderCircle, LogOut, RefreshCw } from "@/lib/icons";
import { BrandLogo } from "@/components/admin/shared/BrandLogo";
import { StaffQueue } from "@/components/dashboard/StaffQueue";
import { getOperationalRole } from "@/lib/admin/role";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";

export function StaffPanel() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isAcceptingOrders, setIsAcceptingOrders] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    try {
      const supabase = getBrowserSupabaseClient();
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === "INITIAL_SESSION") return;
        if (!session) {
          setToken("");
          setEmail("");
          router.replace("/login");
          return;
        }
        setToken(session.access_token);
        setEmail(session.user.email ?? "");
      });
      void (async () => {
        try {
          const { data, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          if (data.session) {
            const role = await getOperationalRole(data.session.user.id);
            if (!active) return;
            if (role === "admin") {
              router.replace("/admin");
            } else if (role !== "petugas") {
              router.replace("/login");
            } else {
              setToken(data.session.access_token);
              setEmail(data.session.user.email ?? "");
            }
          } else {
            router.replace("/login");
          }
        } catch (failure) {
          if (active) {
            setError(
              failure instanceof Error ? failure.message : "Sesi petugas belum dapat diperiksa.",
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
        listener.subscription.unsubscribe();
      };
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Konfigurasi Supabase browser tidak ditemukan.",
      );
      setLoading(false);
    }
  }, [router]);

  async function logout() {
    try {
      const { error: signOutError } = await getBrowserSupabaseClient().auth.signOut();
      if (signOutError) throw signOutError;
      router.replace("/login");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Anda belum berhasil keluar.");
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F8FAFC] text-sm text-slate-500">
        <span className="flex items-center gap-2">
          <LoaderCircle size={18} className="animate-spin text-brand-500" />
          Memeriksa sesi petugas…
        </span>
      </div>
    );
  }

  if (!token) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8FAFC] px-4">
        <div className="max-w-md text-center">
          {error ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
          ) : (
            <p className="text-sm text-slate-500">Mengalihkan ke halaman login…</p>
          )}
          {error && (
            <Link
              href="/login"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-500 px-4 text-sm font-bold text-white"
            >
              Buka halaman login
            </Link>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo role="PETUGAS" />
            <span
              className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex ${
                isAcceptingOrders
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <span
                className={`size-1.5 shrink-0 rounded-full ${
                  isAcceptingOrders ? "bg-emerald-500" : "bg-rose-500"
                }`}
              />
              {isAcceptingOrders ? "Buka · Menerima Pesanan" : "Penerimaan Dijeda"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshKey((v) => v + 1)}
              aria-label="Muat ulang antrean"
              title="Muat ulang antrean"
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-label="Menu profil petugas"
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">
                  {(email || "P").charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[140px] truncate text-xs text-slate-600 sm:block">
                  {email}
                </span>
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-1.5 w-56 rounded-xl border border-[#E2E8F0] bg-white shadow-lg">
                    <div className="border-b border-[#E2E8F0] px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                        Petugas
                      </p>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-800">{email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void logout();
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
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </p>
        )}
        <StaffQueue
          token={token}
          refreshKey={refreshKey}
          canManageAll={false}
          onStatusMeta={({ isAcceptingOrders: accepting }) => setIsAcceptingOrders(accepting)}
        />
      </div>
    </main>
  );
}
