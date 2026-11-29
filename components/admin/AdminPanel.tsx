"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  ClipboardList,
  Clock,
  LoaderCircle,
  Plus,
  WashingMachine,
  X,
} from "@/lib/icons";
import { AdminShell, type AdminTab } from "@/components/admin/AdminShell";
import { EquipmentLoanRequestsPanel } from "@/components/admin/EquipmentLoanRequestsPanel";
import { MembershipsPanel } from "@/components/admin/MembershipsPanel";
import {
  OperationsPanel,
  type BusinessHours,
  type BusinessSettingsDraft,
} from "@/components/admin/OperationsPanel";
import {
  ServicesPanel,
  type Equipment,
  type LaundryItem,
  type Service,
} from "@/components/admin/ServicesPanel";
import { OrderCodeChip } from "@/components/admin/shared/OrderCodeChip";
import {
  OrderDetailDrawer,
  type ManageableOrder,
} from "@/components/admin/shared/OrderDetailDrawer";
import {
  ExpressBadge,
  PaymentStatusBadge,
  PickupTodayBadge,
  QuoteStatusBadge,
  WorkStatusBadge,
  isEstimatedOrderPrice,
  isExpressService,
  isTodayJakarta,
} from "@/components/admin/shared/StatusBadge";
import { StaffQueue, type StaffQueuePreset } from "@/components/dashboard/StaffQueue";
import { adminRequest } from "@/lib/admin/request";
import { getOperationalRole } from "@/lib/admin/role";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
import { formatRupiah } from "@/lib/utils/format";

type PeriodFilter = "today" | "7d" | "month" | "all";

type AdminData = {
  period?: PeriodFilter | "all";
  recentOrders: ManageableOrder[];
  services: Service[];
  items: LaundryItem[];
  equipment: Equipment[];
  settings: BusinessSettingsDraft;
  stats: {
    revenue: number;
    unpaidRevenue: number;
    unpaidCount: number;
    totalOrders: number;
    activeOrdersCount: number;
    completedOrdersCount: number;
    customers: number;
    activeServices: number;
    usedTodayKg: number;
    pendingApprovalCount: number;
  };
};

type ConfigDraft = Pick<AdminData, "services" | "items" | "equipment" | "settings">;

function toConfigDraft(data: AdminData): ConfigDraft {
  return {
    services: data.services.map((s) => ({ ...s })),
    items: data.items.map((i) => ({ ...i })),
    equipment: data.equipment.map((e) => ({ ...e })),
    settings: {
      ...data.settings,
      business_hours: Object.fromEntries(
        Object.entries(data.settings.business_hours).map(([day, hours]) => [day, { ...hours }]),
      ) as BusinessHours,
    },
  };
}

function sameRows(left: Record<string, unknown>, right: Record<string, unknown>, fields: string[]) {
  return fields.every((field) => left[field] === right[field]);
}

function getChangedRows<T extends { id: string }>(draftRows: T[], serverRows: T[], fields: string[]) {
  const serverById = new Map(serverRows.map((row) => [row.id, row]));
  return draftRows.filter((row) => {
    const saved = serverById.get(row.id);
    return !saved || !sameRows(row as Record<string, unknown>, saved as Record<string, unknown>, fields);
  });
}

function hasConfigChanges(draft: ConfigDraft, data: AdminData) {
  return (
    getChangedRows(draft.services, data.services, [
      "name",
      "description",
      "price_per_kg",
      "estimated_days",
      "is_active",
    ]).length > 0 ||
    getChangedRows(draft.items, data.items, ["name", "price", "is_active"]).length > 0 ||
    getChangedRows(draft.equipment, data.equipment, [
      "name",
      "description",
      "price",
      "price_unit",
      "quantity_available",
      "is_active",
    ]).length > 0 ||
    JSON.stringify(draft.settings) !== JSON.stringify(data.settings)
  );
}

function Notice({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${
        error
          ? "border-rose-200 bg-rose-50 text-rose-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }`}
    >
      {children}
    </p>
  );
}

export function AdminPanel() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [draft, setDraft] = useState<ConfigDraft | null>(null);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [period, setPeriod] = useState<PeriodFilter>("month");
  const [ordersSubTab, setOrdersSubTab] = useState<"laundry" | "loans">("laundry");
  const [ordersPreset, setOrdersPreset] = useState<StaffQueuePreset | null>(null);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<ManageableOrder | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [configError, setConfigError] = useState("");
  const [draftNotice, setDraftNotice] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [orderRefreshKey, setOrderRefreshKey] = useState(0);

  const draftInitialized = useRef(false);
  const loadedKey = useRef("");
  const dashboardRequest = useRef<{ key: string; promise: Promise<AdminData> } | null>(null);

  const loadData = useCallback(
    async (
      accessToken: string,
      selectedPeriod: PeriodFilter,
      force = false,
      syncOrders = true,
    ) => {
      const requestKey = `${accessToken}:${selectedPeriod}`;
      if (!force && loadedKey.current === requestKey) return;
      const pending = dashboardRequest.current;
      if (!force && pending?.key === requestKey) {
        await pending.promise;
        return;
      }
      setError("");
      const promise = adminRequest<AdminData>(
        accessToken,
        `/api/admin/dashboard?period=${selectedPeriod}`,
      );
      dashboardRequest.current = { key: requestKey, promise };
      try {
        const result = await promise;
        loadedKey.current = requestKey;
        setData(result);
        setToken(accessToken);
        if (!draftInitialized.current) {
          draftInitialized.current = true;
          setDraft(toConfigDraft(result));
        } else if (force && syncOrders) {
          setOrderRefreshKey((v) => v + 1);
        }
      } finally {
        if (dashboardRequest.current?.key === requestKey) dashboardRequest.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    try {
      const supabase = getBrowserSupabaseClient();
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active || _event === "INITIAL_SESSION") return;
        if (!session) {
          setToken("");
          setData(null);
          setEmail("");
          setDraft(null);
          draftInitialized.current = false;
          loadedKey.current = "";
          dashboardRequest.current = null;
          router.replace("/login");
          return;
        }
        setEmail(session.user.email ?? "");
        void loadData(session.access_token, period).catch((failure) => {
          if (active) {
            setError(
              failure instanceof Error ? failure.message : "Akses admin tidak berhasil.",
            );
          }
        });
      });

      void (async () => {
        try {
          const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          if (!active) return;
          const session = sessionData.session;
          if (!session) {
            router.replace("/login");
            return;
          }

          setEmail(session.user.email ?? "");
          const role = await getOperationalRole(session.user.id);
          if (!active) return;
          if (role === "petugas") {
            router.replace("/petugas");
            return;
          }
          if (role !== "admin") {
            router.replace("/login");
            return;
          }

          setToken(session.access_token);
          await loadData(session.access_token, period);
        } catch (failure) {
          if (active) {
            setError(
              failure instanceof Error ? failure.message : "Akses admin tidak berhasil.",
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
      setConfigError(
        failure instanceof Error
          ? failure.message
          : "Konfigurasi Supabase browser tidak ditemukan.",
      );
      setLoading(false);
    }
  }, [loadData, period, router]);

  const refresh = useCallback(async () => {
    if (!token) return;
    setRefreshing(true);
    try {
      await loadData(token, period, true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Data gagal dimuat ulang.");
    } finally {
      setRefreshing(false);
    }
  }, [loadData, period, token]);

  async function changePeriod(nextPeriod: PeriodFilter) {
    setPeriod(nextPeriod);
    if (!token) return;
    setRefreshing(true);
    try {
      await loadData(token, nextPeriod, false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Data periode gagal dimuat.");
    } finally {
      setRefreshing(false);
    }
  }

  async function logout() {
    await getBrowserSupabaseClient().auth.signOut();
    setData(null);
    setToken("");
    setDraft(null);
    draftInitialized.current = false;
    loadedKey.current = "";
    dashboardRequest.current = null;
  }

  function stageCatalogChange(payload: Record<string, unknown>) {
    if (!draft || typeof payload.kind !== "string" || typeof payload.name !== "string") return;
    const id = typeof payload.id === "string" ? payload.id : crypto.randomUUID();
    const createdAt = new Date().toISOString();
    setDraft((current) => {
      if (!current) return current;
      if (payload.kind === "service") {
        const previous = current.services.find((item) => item.id === id);
        const entry: Service = {
          id,
          name: payload.name as string,
          slug: previous?.slug ?? null,
          description: typeof payload.description === "string" ? payload.description || null : null,
          price_per_kg: Number(payload.pricePerKg),
          estimated_days: Number(payload.estimatedDays),
          is_active: payload.isActive === true,
          created_at: previous?.created_at ?? createdAt,
        };
        return {
          ...current,
          services: previous
            ? current.services.map((item) => (item.id === id ? entry : item))
            : [...current.services, entry],
        };
      }
      if (payload.kind === "item") {
        const previous = current.items.find((item) => item.id === id);
        const entry: LaundryItem = {
          id,
          name: payload.name as string,
          slug: previous?.slug ?? "",
          price: Number(payload.price),
          is_active: payload.isActive === true,
          created_at: previous?.created_at ?? createdAt,
        };
        return {
          ...current,
          items: previous
            ? current.items.map((item) => (item.id === id ? entry : item))
            : [...current.items, entry],
        };
      }
      if (payload.kind === "equipment") {
        const previous = current.equipment.find((item) => item.id === id);
        const entry: Equipment = {
          id,
          name: payload.name as string,
          description: typeof payload.description === "string" ? payload.description || null : null,
          price: typeof payload.price === "number" ? payload.price : null,
          price_unit:
            payload.priceUnit === "hari" ||
            payload.priceUnit === "minggu" ||
            payload.priceUnit === "bulan"
              ? payload.priceUnit
              : null,
          quantity_available: Number(payload.quantityAvailable),
          is_active: payload.isActive === true,
          created_at: previous?.created_at ?? createdAt,
        };
        return {
          ...current,
          equipment: previous
            ? current.equipment.map((item) => (item.id === id ? entry : item))
            : [...current.equipment, entry],
        };
      }
      return current;
    });
    setDraftNotice("Perubahan belum disimpan.");
  }

  async function saveConfig() {
    if (!token || !data || !draft) return;
    setSavingConfig(true);
    setConfigError("");
    try {
      const changedServices = getChangedRows(draft.services, data.services, [
        "name",
        "description",
        "price_per_kg",
        "estimated_days",
        "is_active",
      ]);
      const changedItems = getChangedRows(draft.items, data.items, ["name", "price", "is_active"]);
      const changedEquipment = getChangedRows(draft.equipment, data.equipment, [
        "name",
        "description",
        "price",
        "price_unit",
        "quantity_available",
        "is_active",
      ]);
      const payload = {
        services: changedServices.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          pricePerKg: s.price_per_kg,
          estimatedDays: s.estimated_days,
          isActive: s.is_active,
          createdAt: s.created_at,
        })),
        items: changedItems.map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          isActive: i.is_active,
          createdAt: i.created_at,
        })),
        equipment: changedEquipment.map((e) => ({
          id: e.id,
          name: e.name,
          description: e.description,
          price: e.price,
          priceUnit: e.price_unit,
          quantityAvailable: e.quantity_available,
          isActive: e.is_active,
          createdAt: e.created_at,
        })),
        ...(JSON.stringify(draft.settings) !== JSON.stringify(data.settings)
          ? {
              settings: {
                dailyCapacityKg: draft.settings.daily_capacity_kg,
                isAcceptingOrders: draft.settings.is_accepting_orders,
                businessHours: draft.settings.business_hours,
              },
            }
          : {}),
      };
      await adminRequest(token, "/api/admin/catalog", "PUT", payload);
      try {
        const fresh = await adminRequest<AdminData>(
          token,
          `/api/admin/dashboard?period=${period}`,
        );
        setData(fresh);
        setDraft(toConfigDraft(fresh));
        setDraftNotice("Semua perubahan berhasil disimpan.");
      } catch (refreshFailure) {
        setConfigError(
          refreshFailure instanceof Error
            ? `Perubahan tersimpan, tetapi data terbaru gagal dimuat: ${refreshFailure.message}`
            : "Perubahan tersimpan, tetapi data terbaru gagal dimuat.",
        );
      }
    } catch (failure) {
      setConfigError(
        failure instanceof Error ? failure.message : "Perubahan belum dapat disimpan.",
      );
    } finally {
      setSavingConfig(false);
    }
  }

  function discardDraft() {
    if (!data) return;
    setDraft(toConfigDraft(data));
    setDraftNotice("Perubahan dibatalkan.");
  }

  const recentFive = useMemo(
    () => (data?.recentOrders.filter((o) => !o.archived_at) ?? []).slice(0, 5),
    [data],
  );
  const pendingCount = data?.stats.pendingApprovalCount ?? 0;
  const dirty = Boolean(data && draft && hasConfigChanges(draft, data));

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F8FAFC] text-sm text-slate-500">
        <span className="flex items-center gap-2">
          <LoaderCircle size={18} className="animate-spin text-brand-500" />
          Memeriksa sesi admin…
        </span>
      </div>
    );
  }

  if (configError && !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Notice error>{configError}</Notice>
      </div>
    );
  }

  if (!data || !token) {
    return (
      <main className="mx-auto grid min-h-screen max-w-xl content-center gap-4 px-4">
        {error ? (
          <Notice error>{error}</Notice>
        ) : (
          <p className="text-center text-sm text-slate-500">Mengalihkan ke halaman login…</p>
        )}
        {token && (
          <button
            type="button"
            onClick={() =>
              void loadData(token, period, true).catch((failure) =>
                setError(
                  failure instanceof Error ? failure.message : "Data admin belum dapat dimuat.",
                ),
              )
            }
            className="min-h-11 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-bold text-slate-800"
          >
            Coba muat ulang
          </button>
        )}
      </main>
    );
  }

  const capacityKg = Math.max(1, Number(data.settings.daily_capacity_kg) || 1);
  const quotaPct = Math.min(100, Math.round((data.stats.usedTodayKg / capacityKg) * 100));

  return (
    <AdminShell
      tab={tab}
      onTabChange={setTab}
      email={email}
      isAcceptingOrders={data.settings.is_accepting_orders}
      onRefresh={() => void refresh()}
      refreshing={refreshing}
      onLogout={() => void logout()}
      dirty={dirty}
      onSave={() => void saveConfig()}
      onDiscard={discardDraft}
      savingConfig={savingConfig}
      draftNotice={draftNotice}
    >
      <div className="space-y-5">
        {error && <Notice error>{error}</Notice>}
        {!dirty && draftNotice && (
          <p role="status" className="text-sm font-medium text-emerald-700">
            {draftNotice}
          </p>
        )}
        {configError && <Notice error>{configError}</Notice>}

        {/* ── TAB 1: RINGKASAN ── */}
        {tab === "overview" && (
          <section className="space-y-5">
            {/* Period Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-500">
                Pantau pendapatan, piutang, kapasitas harian, dan pesanan masuk.
              </p>
              <div
                className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1"
                role="group"
                aria-label="Filter periode ringkasan"
              >
                {(
                  [
                    { key: "today", label: "Hari Ini" },
                    { key: "7d", label: "7 Hari" },
                    { key: "month", label: "Bulan Ini" },
                    { key: "all", label: "Semua" },
                  ] as const
                ).map((item) => {
                  const active = period === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => void changePeriod(item.key)}
                      className={`min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-brand-500 text-white"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Operational KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* 1. Pendapatan Lunas */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Pendapatan Lunas
                  </p>
                  <span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Banknote size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 text-2xl font-extrabold text-slate-900">
                  {formatRupiah(data.stats.revenue)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Pembayaran tercatat lunas</p>
              </div>

              {/* 2. Menunggu Pembayaran / Piutang (clickable -> Pesanan Belum Bayar) */}
              <button
                type="button"
                onClick={() => {
                  setOrdersSubTab("laundry");
                  setOrdersPreset({ key: Date.now(), tab: "all", paymentStatus: "UNPAID" });
                  setTab("orders");
                }}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-amber-300 hover:bg-amber-50/20"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Menunggu Bayar
                  </p>
                  <span className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
                    <Clock size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 text-2xl font-extrabold text-slate-900">
                  {formatRupiah(data.stats.unpaidRevenue)}
                </p>
                <p className="tabular-nums mt-1 text-xs text-slate-500">
                  {data.stats.unpaidCount} pesanan · Piutang aktif (semua periode)
                </p>
              </button>

              {/* 3. Total Pesanan (aktif vs selesai) */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Total Pesanan
                  </p>
                  <span className="grid size-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
                    <ClipboardList size={17} aria-hidden="true" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.stats.totalOrders.toLocaleString("id-ID")}
                </p>
                <p className="tabular-nums mt-1 text-xs text-slate-500">
                  <span className="font-semibold text-sky-700">
                    {data.stats.activeOrdersCount} aktif
                  </span>{" "}
                  ·{" "}
                  <span className="font-semibold text-emerald-700">
                    {data.stats.completedOrdersCount} selesai
                  </span>
                </p>
              </div>

              {/* 4. Kuota Harian + Progress Bar */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Kuota Harian
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      data.settings.is_accepting_orders
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {data.settings.is_accepting_orders ? "Menerima" : "Dijeda"}
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 text-xl font-extrabold text-slate-900">
                  {data.stats.usedTodayKg.toLocaleString("id-ID")}{" "}
                  <span className="text-sm font-normal text-slate-500">
                    / {capacityKg.toLocaleString("id-ID")} kg
                  </span>
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      quotaPct >= 90
                        ? "bg-rose-500"
                        : quotaPct >= 70
                          ? "bg-amber-400"
                          : "bg-brand-500"
                    }`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
                {pendingCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTab("orders")}
                    className="mt-2 cursor-pointer text-xs font-bold text-amber-700 hover:underline"
                  >
                    {pendingCount} perlu persetujuan kuota →
                  </button>
                ) : (
                  <p className="tabular-nums mt-1.5 text-xs text-slate-500">
                    {quotaPct}% terpakai hari ini
                  </p>
                )}
              </div>
            </div>

            {/* Pesanan Terbaru (max 5 rows) */}
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Pesanan Terbaru</h2>
                  <p className="text-xs text-slate-500">5 transaksi terakhir (semua periode)</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("orders")}
                  className="cursor-pointer text-xs font-bold text-brand-700 hover:underline sm:text-sm"
                >
                  Lihat Semua Pesanan →
                </button>
              </div>

              {recentFive.length === 0 ? (
                <div className="py-12 text-center">
                  <ClipboardList size={28} className="mx-auto text-slate-300" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    Belum ada pesanan aktif
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Kode &amp; Layanan</th>
                          <th className="px-5 py-3">Pelanggan</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Total</th>
                          <th className="px-5 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {recentFive.map((order) => {
                          const isEstimated = isEstimatedOrderPrice(order);
                          return (
                            <tr key={order.id} className="transition-colors hover:bg-slate-50/60">
                              <td className="px-5 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <OrderCodeChip code={order.order_code} />
                                  {isExpressService(order.service_name) && <ExpressBadge />}
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500">{order.service_name}</p>
                              </td>
                              <td className="px-5 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">
                                    {order.customer_name || "Pelanggan"}
                                  </span>
                                  {isTodayJakarta(order.pickup_at) && <PickupTodayBadge />}
                                </div>
                                <p className="text-xs text-slate-500">{order.contact_phone}</p>
                              </td>
                              <td className="px-5 py-3">
                                <div className="flex flex-wrap gap-1.5">
                                  <WorkStatusBadge status={order.process_status} />
                                  <QuoteStatusBadge status={order.price_quote_status} />
                                </div>
                              </td>
                              <td className="tabular-nums px-5 py-3 text-right">
                                <div className="flex flex-col items-end gap-1">
                                  {order.total_price === null ? (
                                    <span className="text-xs font-normal italic text-slate-400">
                                      Menunggu timbang
                                    </span>
                                  ) : (
                                    <span
                                      className={
                                        isEstimated
                                          ? "font-semibold text-slate-500"
                                          : "font-bold text-slate-900"
                                      }
                                    >
                                      {isEstimated
                                        ? `Est. ${formatRupiah(Number(order.total_price))}`
                                        : formatRupiah(Number(order.total_price))}
                                    </span>
                                  )}
                                  <PaymentStatusBadge status={order.payment_status} />
                                </div>
                              </td>
                              <td className="px-5 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setDetailOrder(order)}
                                  className="min-h-8 cursor-pointer rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  Kelola
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile compact list */}
                  <div className="divide-y divide-[#E2E8F0] sm:hidden">
                    {recentFive.map((order) => {
                      const isEstimated = isEstimatedOrderPrice(order);
                      return (
                        <div
                          key={order.id}
                          className="flex items-center justify-between gap-3 px-4 py-3.5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <OrderCodeChip code={order.order_code} />
                              {isExpressService(order.service_name) && <ExpressBadge />}
                            </div>
                            <p className="mt-1 truncate text-sm font-bold text-slate-900">
                              {order.customer_name || "Pelanggan"}
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              <WorkStatusBadge status={order.process_status} />
                              <QuoteStatusBadge status={order.price_quote_status} />
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                            <p
                              className={`tabular-nums text-sm ${
                                isEstimated
                                  ? "font-semibold text-slate-500"
                                  : "font-bold text-slate-900"
                              }`}
                            >
                              {order.total_price === null
                                ? "—"
                                : isEstimated
                                  ? `Est. ${formatRupiah(Number(order.total_price))}`
                                  : formatRupiah(Number(order.total_price))}
                            </p>
                            <PaymentStatusBadge status={order.payment_status} />
                            <button
                              type="button"
                              onClick={() => setDetailOrder(order)}
                              className="mt-1 min-h-8 cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-semibold text-slate-700"
                            >
                              Kelola
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* ── TAB 2: PESANAN ── */}
        {tab === "orders" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-xl border border-[#E2E8F0] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setOrdersSubTab("laundry")}
                  className={`min-h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                    ordersSubTab === "laundry"
                      ? "bg-brand-500 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Pesanan Laundry
                </button>
                <button
                  type="button"
                  onClick={() => setOrdersSubTab("loans")}
                  className={`min-h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                    ordersSubTab === "loans"
                      ? "bg-brand-500 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Permintaan Sewa Alat
                </button>
              </div>

              {ordersSubTab === "laundry" && (
                <button
                  type="button"
                  onClick={() => setCreateOrderOpen(true)}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-600 sm:text-sm"
                >
                  <Plus size={16} aria-hidden="true" />
                  Buat Pesanan Kiloan
                </button>
              )}
            </div>

            {ordersSubTab === "laundry" ? (
              <StaffQueue
                token={token}
                refreshKey={orderRefreshKey}
                canManageAll
                externalPreset={ordersPreset}
                onOrderMutated={() => void loadData(token, period, true, false)}
              />
            ) : (
              <EquipmentLoanRequestsPanel token={token} refreshKey={orderRefreshKey} />
            )}
          </section>
        )}

        {/* ── TAB 3: LAYANAN & HARGA ── */}
        {tab === "services" && draft && (
          <ServicesPanel
            services={draft.services}
            items={draft.items}
            equipment={draft.equipment}
            onSave={stageCatalogChange}
          />
        )}

        {/* ── TAB 4: MEMBERSHIP ── */}
        {tab === "members" && (
          <MembershipsPanel token={token} refreshKey={orderRefreshKey} />
        )}

        {/* ── TAB 5: PENGATURAN ── */}
        {tab === "operations" && draft && (
          <OperationsPanel
            settings={draft.settings}
            usedTodayKg={data.stats.usedTodayKg}
            dirty={dirty}
            saving={savingConfig}
            onSave={() => void saveConfig()}
            onChange={(settings) =>
              setDraft((current) => (current ? { ...current, settings } : current))
            }
          />
        )}
      </div>

      {/* Create Kiloan Order Modal */}
      {createOrderOpen && (
        <CreateOrderModal
          services={data.services}
          onClose={() => setCreateOrderOpen(false)}
          onCreate={async (payload) => {
            await adminRequest(token, "/api/admin/orders", "POST", payload);
            setCreateOrderOpen(false);
            await refresh();
          }}
        />
      )}

      {/* Order Detail Drawer (used from Ringkasan) */}
      <OrderDetailDrawer
        order={detailOrder}
        canManageAll
        onClose={() => setDetailOrder(null)}
        onPatch={async (id, payload) => {
          await adminRequest(token, "/api/admin/orders", "PATCH", { id, ...payload });
          await refresh();
          setDetailOrder(null);
        }}
        onArchive={async (id) => {
          await adminRequest(token, `/api/admin/orders?id=${encodeURIComponent(id)}`, "DELETE");
          await refresh();
        }}
      />
    </AdminShell>
  );
}

function CreateOrderModal({
  services,
  onClose,
  onCreate,
}: {
  services: Service[];
  onClose: () => void;
  onCreate: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      await onCreate({
        customerName: form.get("customerName"),
        phone: form.get("phone"),
        pickupAddress: form.get("pickupAddress"),
        serviceId: form.get("serviceId"),
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Pesanan tidak dapat dibuat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-order-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h2 id="create-order-title" className="text-base font-bold text-slate-900">
            Buat Pesanan Kiloan
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal buat pesanan"
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          <label className="block text-sm font-semibold text-slate-800">
            Nama pelanggan
            <input
              required
              name="customerName"
              placeholder="Contoh: Budi Santoso"
              className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Nomor WhatsApp
            <input
              required
              name="phone"
              placeholder="08xxxxxxxxxx"
              className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Alamat penjemputan
            <textarea
              required
              minLength={8}
              rows={2}
              name="pickupAddress"
              placeholder="Alamat lengkap penjemputan"
              className="mt-1.5 w-full resize-y rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Pilih layanan kiloan
            <select
              required
              name="serviceId"
              className="mt-1.5 min-h-10 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-normal"
            >
              <option value="">Pilih layanan</option>
              {services
                .filter((s) => s.is_active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {formatRupiah(s.price_per_kg)}/kg
                  </option>
                ))}
            </select>
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-10 cursor-pointer rounded-xl bg-brand-500 px-4 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {busy ? "Menyimpan…" : "Simpan Pesanan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
