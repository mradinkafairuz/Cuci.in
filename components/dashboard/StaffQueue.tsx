"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ClipboardList,
  PackageOpen,
  Scale,
  Search,
  Zap,
} from "@/lib/icons";
import { OrderCodeChip } from "@/components/admin/shared/OrderCodeChip";
import {
  OrderDetailDrawer,
  type ManageableOrder,
} from "@/components/admin/shared/OrderDetailDrawer";
import {
  ExpressBadge,
  PaymentStatusBadge,
  PickupTodayBadge,
  PROCESS_STATUS_LABELS,
  QuoteStatusBadge,
  WorkStatusBadge,
  isEstimatedOrderPrice,
  isExpressService,
  isTodayJakarta,
  type ProcessStatus,
} from "@/components/admin/shared/StatusBadge";
import { WeightDrawer, type WeighableOrder } from "@/components/admin/shared/WeightDrawer";
import { adminRequest } from "@/lib/admin/request";
import { usePublicCatalog } from "@/lib/hooks/use-public-catalog";
import { formatRupiah } from "@/lib/utils/format";
import { formatPickupWindow } from "@/lib/utils/pickup-schedule";

type QuoteOrder = {
  id: string;
  code: string;
  orderType: "KILOAN" | "SATUAN";
  quoteStatus: "MENUNGGU_TIMBANG" | "MENUNGGU_PERSETUJUAN";
  processStatus: ProcessStatus;
  paymentStatus?: "UNPAID" | "PAID";
  customerName: string;
  phone: string;
  pickupAt?: string | null;
  pickupAddress?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  serviceId: string | null;
  serviceName: string;
  pricePerKg: number | null;
  weightKg: number | null;
  total: number | null;
  discountPercent: number;
  discountAmount: number;
  createdAt: string;
  items: { name: string; processingMethod: string; unitPrice: number; quantity: number }[];
};

type UnifiedRow = ManageableOrder & {
  quoteItems?: QuoteOrder["items"];
  fromQuoteQueue?: boolean;
};

export type StaffTabKey = "weigh" | "approval" | "in_progress" | "done" | "all";
export type PaymentFilterKey = "ALL" | "UNPAID" | "PAID";

export type StaffQueuePreset = {
  key: number;
  tab?: StaffTabKey;
  paymentStatus?: PaymentFilterKey;
  expressOnly?: boolean;
};

export function StaffQueue({
  token,
  refreshKey = 0,
  canManageAll = false,
  onStatusMeta,
  externalPreset,
  onOrderMutated,
}: {
  token: string;
  refreshKey?: number;
  canManageAll?: boolean;
  onStatusMeta?: (meta: { isAcceptingOrders: boolean }) => void;
  externalPreset?: StaffQueuePreset | null;
  onOrderMutated?: () => void;
}) {
  const { catalog } = usePublicCatalog();
  const services = catalog?.services ?? [];

  const [activeTab, setActiveTab] = useState<StaffTabKey>("weigh");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilterKey>("ALL");
  const [expressOnly, setExpressOnly] = useState(false);
  const [pickupTodayOnly, setPickupTodayOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [quoteOrders, setQuoteOrders] = useState<QuoteOrder[]>([]);
  const [adminOrders, setAdminOrders] = useState<ManageableOrder[]>([]);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mutationKey, setMutationKey] = useState(0);

  const [weighOrder, setWeighOrder] = useState<WeighableOrder | null>(null);
  const [detailOrder, setDetailOrder] = useState<ManageableOrder | null>(null);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.tab) setActiveTab(externalPreset.tab);
    if (externalPreset.paymentStatus !== undefined) setPaymentFilter(externalPreset.paymentStatus);
    if (externalPreset.expressOnly !== undefined) setExpressOnly(externalPreset.expressOnly);
    setPickupTodayOnly(false);
    setPage(1);
  }, [externalPreset]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchAll = useCallback(async () => {
    const queryStatus =
      activeTab === "done" ? "SELESAI" : activeTab === "all" ? statusFilter : "ALL";
    const params = new URLSearchParams({
      page: String(page),
      status: queryStatus,
      paymentStatus: paymentFilter,
      search,
      includeArchived: String(canManageAll && activeTab === "all" && showArchived),
    });

    const [quoteRes, ordersRes] = await Promise.all([
      fetch("/api/orders", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      }).then(async (res) => {
        const json = (await res.json()) as { orders?: QuoteOrder[]; error?: string };
        if (!res.ok || !json.orders) {
          throw new Error(json.error ?? "Antrean penawaran belum dapat dimuat.");
        }
        return json.orders;
      }),
      adminRequest<{
        orders: ManageableOrder[];
        hasMore: boolean;
        isAcceptingOrders?: boolean;
      }>(token, `/api/admin/orders?${params}`),
    ]);

    setQuoteOrders(quoteRes);
    setAdminOrders(ordersRes.orders);
    setHasMore(ordersRes.hasMore);
    if (typeof ordersRes.isAcceptingOrders === "boolean" && onStatusMeta) {
      onStatusMeta({ isAcceptingOrders: ordersRes.isAcceptingOrders });
    }
  }, [activeTab, canManageAll, onStatusMeta, page, paymentFilter, search, showArchived, statusFilter, token]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchAll()
      .catch((failure) => {
        if (active) {
          setError(
            failure instanceof Error ? failure.message : "Antrean pesanan belum dapat dimuat.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAll, mutationKey, refreshKey]);

  const adminById = useMemo(
    () => new Map(adminOrders.map((order) => [order.id, order])),
    [adminOrders],
  );

  const mergedQuoteRows = useMemo<UnifiedRow[]>(() => {
    return quoteOrders.map((q) => {
      const matched = adminById.get(q.id);
      return {
        id: q.id,
        order_code: q.code,
        customer_name: matched?.customer_name ?? q.customerName,
        customer_message: matched?.customer_message ?? null,
        contact_phone: matched?.contact_phone ?? q.phone,
        pickup_address: matched?.pickup_address ?? q.pickupAddress ?? "-",
        pickup_latitude: matched?.pickup_latitude ?? q.pickupLatitude ?? null,
        pickup_longitude: matched?.pickup_longitude ?? q.pickupLongitude ?? null,
        order_type: q.orderType,
        service_id: q.serviceId,
        service_name: matched?.service_name ?? q.serviceName,
        weight_kg: q.weightKg,
        total_price: q.total,
        membership_discount_percent: matched?.membership_discount_percent ?? q.discountPercent,
        membership_discount_amount: matched?.membership_discount_amount ?? q.discountAmount,
        process_status: matched?.process_status ?? q.processStatus,
        payment_status: matched?.payment_status ?? q.paymentStatus ?? "UNPAID",
        price_quote_status: q.quoteStatus,
        capacity_approval_status: matched?.capacity_approval_status ?? "NOT_REQUIRED",
        created_at: q.createdAt,
        pickup_at: matched?.pickup_at ?? q.pickupAt ?? null,
        archived_at: null,
        notes: matched?.notes ?? null,
        quoteItems: q.items,
        fromQuoteQueue: true,
      };
    });
  }, [adminById, quoteOrders]);

  const weighRows = useMemo(
    () => mergedQuoteRows.filter((row) => row.price_quote_status === "MENUNGGU_TIMBANG"),
    [mergedQuoteRows],
  );

  const approvalRows = useMemo(
    () => mergedQuoteRows.filter((row) => row.price_quote_status === "MENUNGGU_PERSETUJUAN"),
    [mergedQuoteRows],
  );

  const inProgressRows = useMemo(
    () =>
      adminOrders.filter(
        (order) =>
          !order.archived_at &&
          order.process_status !== "SELESAI" &&
          order.process_status !== "DIBATALKAN" &&
          order.price_quote_status !== "MENUNGGU_TIMBANG" &&
          order.price_quote_status !== "MENUNGGU_PERSETUJUAN",
      ),
    [adminOrders],
  );

  const doneRows = useMemo(
    () => adminOrders.filter((order) => order.process_status === "SELESAI" && !order.archived_at),
    [adminOrders],
  );

  // Deduplicated set for KPI counts
  const kpiStats = useMemo(() => {
    const uniqueOrders = new Map<string, ManageableOrder>();
    for (const o of adminOrders) uniqueOrders.set(o.id, o);
    for (const q of mergedQuoteRows) {
      if (!uniqueOrders.has(q.id)) uniqueOrders.set(q.id, q);
    }
    let pickupTodayCount = 0;
    let expressActiveCount = 0;
    uniqueOrders.forEach((order) => {
      if (order.archived_at || order.process_status === "DIBATALKAN") return;
      if (isTodayJakarta(order.pickup_at)) pickupTodayCount += 1;
      if (order.process_status !== "SELESAI" && isExpressService(order.service_name)) {
        expressActiveCount += 1;
      }
    });
    return {
      needWeighCount: weighRows.length,
      pickupTodayCount,
      expressActiveCount,
    };
  }, [adminOrders, mergedQuoteRows, weighRows.length]);

  const visibleRows = useMemo<UnifiedRow[]>(() => {
    let base: UnifiedRow[] = [];
    if (activeTab === "weigh") base = weighRows;
    else if (activeTab === "approval") base = approvalRows;
    else if (activeTab === "in_progress") base = inProgressRows;
    else if (activeTab === "done") base = doneRows;
    else base = adminOrders;

    return base.filter((row) => {
      if ((activeTab === "weigh" || activeTab === "approval") && search) {
        const needle = search.toLowerCase();
        const matchedSearch =
          row.order_code.toLowerCase().includes(needle) ||
          (row.customer_name ?? "").toLowerCase().includes(needle) ||
          row.contact_phone.toLowerCase().includes(needle);
        if (!matchedSearch) return false;
      }
      if (paymentFilter !== "ALL" && row.payment_status !== paymentFilter) return false;
      if (expressOnly && !isExpressService(row.service_name)) return false;
      if (pickupTodayOnly && !isTodayJakarta(row.pickup_at)) return false;
      return true;
    });
  }, [
    activeTab,
    adminOrders,
    approvalRows,
    doneRows,
    expressOnly,
    inProgressRows,
    paymentFilter,
    pickupTodayOnly,
    search,
    weighRows,
  ]);

  async function submitQuote(orderId: string, weightKg: number, serviceId: string) {
    setError("");
    setNotice("");
    const response = await fetch(`/api/orders/${orderId}/quote`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ weightKg, serviceId }),
    });
    const result = (await response.json()) as {
      error?: string;
      quote?: { code: string; discountPercent: number; discountAmount: number };
    };
    if (!response.ok) {
      throw new Error(result.error ?? "Penawaran belum dapat dikirim.");
    }
    const discountNotice = result.quote && result.quote.discountAmount > 0
      ? ` Diskon membership ${result.quote.discountPercent}% (${formatRupiah(result.quote.discountAmount)}) sudah diterapkan.`
      : "";
    setNotice(`Penawaran harga untuk ${result.quote?.code ?? "pesanan"} berhasil dikirim.${discountNotice}`);
    setMutationKey((v) => v + 1);
    onOrderMutated?.();
  }

  async function patchOrder(id: string, payload: Record<string, unknown>) {
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      await adminRequest(token, "/api/admin/orders", "PATCH", { id, ...payload });
      setMutationKey((v) => v + 1);
      onOrderMutated?.();
      setDetailOrder((current) => {
        if (!current || current.id !== id) return current;
        return {
          ...current,
          ...(payload.processStatus ? { process_status: payload.processStatus as ProcessStatus } : {}),
          ...(payload.paymentStatus ? { payment_status: payload.paymentStatus as "PAID" | "UNPAID" } : {}),
          ...(payload.customerMessage !== undefined
            ? { customer_message: String(payload.customerMessage).trim() || null }
            : {}),
        };
      });
    } finally {
      setBusyId("");
    }
  }

  async function archiveOrder(id: string) {
    await adminRequest(token, `/api/admin/orders?id=${encodeURIComponent(id)}`, "DELETE");
    setMutationKey((v) => v + 1);
    onOrderMutated?.();
  }

  function openWeighForRow(row: ManageableOrder) {
    setWeighOrder({
      id: row.id,
      code: row.order_code,
      customerName: row.customer_name || "Pelanggan",
      phone: row.contact_phone,
      serviceId: row.service_id,
      serviceName: row.service_name,
      weightKg: row.weight_kg,
    });
  }

  const tabs: { key: StaffTabKey; label: string; count?: number }[] = [
    { key: "weigh", label: "Perlu Ditimbang", count: weighRows.length },
    { key: "approval", label: "Tunggu Persetujuan", count: approvalRows.length },
    { key: "in_progress", label: "Proses / Dikerjakan", count: inProgressRows.length },
    { key: "done", label: "Selesai" },
    { key: "all", label: "Semua Pesanan" },
  ];

  const weighKpiActive = activeTab === "weigh" && !pickupTodayOnly && !expressOnly;

  return (
    <div className="space-y-4">
      {/* KPI Mini Strip (1 baris tipis, clickable sebagai filter cepat) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          aria-pressed={weighKpiActive}
          onClick={() => {
            setActiveTab("weigh");
            setPickupTodayOnly(false);
            setExpressOnly(false);
            setPage(1);
          }}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left transition-colors ${
            weighKpiActive
              ? "border-amber-400 bg-amber-50/30 ring-2 ring-amber-400/20"
              : "border-[#E2E8F0] hover:border-amber-300"
          }`}
        >
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-slate-500">Perlu Ditimbang</p>
            <p className="tabular-nums text-lg font-extrabold text-slate-900">
              {kpiStats.needWeighCount}
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
            <Scale size={16} aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          aria-pressed={pickupTodayOnly}
          onClick={() => {
            const next = !pickupTodayOnly;
            setPickupTodayOnly(next);
            if (next) setActiveTab("all");
            setPage(1);
          }}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left transition-colors ${
            pickupTodayOnly
              ? "border-blue-500 bg-blue-50/30 ring-2 ring-blue-500/20"
              : "border-[#E2E8F0] hover:border-blue-300"
          }`}
        >
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-slate-500">Jemput Hari Ini</p>
            <p className="tabular-nums text-lg font-extrabold text-slate-900">
              {kpiStats.pickupTodayCount}
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
            <CalendarDays size={16} aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          aria-pressed={expressOnly}
          onClick={() => {
            const next = !expressOnly;
            setExpressOnly(next);
            if (next) setActiveTab("all");
            setPage(1);
          }}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left transition-colors ${
            expressOnly
              ? "border-orange-500 bg-orange-50/30 ring-2 ring-orange-500/20"
              : "border-[#E2E8F0] hover:border-orange-300"
          }`}
        >
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-slate-500">Express Aktif</p>
            <p className="tabular-nums text-lg font-extrabold text-slate-900">
              {kpiStats.expressActiveCount}
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-50 text-orange-700">
            <Zap size={16} weight="fill" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Actionable Status Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter antrean pesanan">
        {tabs.map((tabItem) => {
          const active = activeTab === tabItem.key;
          return (
            <button
              key={tabItem.key}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => {
                setActiveTab(tabItem.key);
                setPage(1);
              }}
              className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-colors duration-150 sm:text-sm ${
                active
                  ? "bg-brand-500 text-white"
                  : "border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span>{tabItem.label}</span>
              {typeof tabItem.count === "number" && (
                <span
                  className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : tabItem.key === "weigh" && tabItem.count > 0
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {tabItem.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search & Quick Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[210px] flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            aria-label="Cari kode, nama pelanggan, atau nomor"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari kode pesanan, nama, atau nomor WA..."
            className="min-h-10 w-full rounded-xl border border-[#E2E8F0] bg-white pr-3.5 pl-9 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <select
          aria-label="Filter status pembayaran"
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value as PaymentFilterKey);
            setPage(1);
          }}
          className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-slate-700"
        >
          <option value="ALL">Semua Pembayaran</option>
          <option value="UNPAID">Belum Bayar</option>
          <option value="PAID">Lunas</option>
        </select>

        <button
          type="button"
          aria-pressed={expressOnly}
          onClick={() => {
            setExpressOnly((v) => !v);
            setPage(1);
          }}
          className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition-colors ${
            expressOnly
              ? "border-orange-300 bg-orange-50 text-orange-800"
              : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Zap size={14} weight={expressOnly ? "fill" : "regular"} aria-hidden="true" />
          Hanya Express
        </button>

        {activeTab === "all" && (
          <>
            <select
              aria-label="Filter status pengerjaan"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-slate-700"
            >
              <option value="ALL">Semua Status Kerja</option>
              {Object.entries(PROCESS_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            {canManageAll && (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => {
                    setShowArchived(e.target.checked);
                    setPage(1);
                  }}
                  className="size-4 accent-brand-600"
                />
                Tampilkan arsip
              </label>
            )}
          </>
        )}
      </div>

      {/* Active Filter Summary Strip */}
      {(pickupTodayOnly || expressOnly || paymentFilter !== "ALL") && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span>Filter aktif:</span>
          {paymentFilter !== "ALL" && (
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-semibold text-slate-800">
              {paymentFilter === "UNPAID" ? "Belum Bayar" : "Lunas"}
            </span>
          )}
          {pickupTodayOnly && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
              Jemput Hari Ini
            </span>
          )}
          {expressOnly && (
            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 font-semibold text-orange-700">
              Express / Kilat
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setPaymentFilter("ALL");
              setPickupTodayOnly(false);
              setExpressOnly(false);
              setPage(1);
            }}
            className="cursor-pointer font-semibold text-brand-700 hover:underline"
          >
            Reset filter
          </button>
        </div>
      )}

      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-xl border border-[#E2E8F0] bg-white"
            />
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 text-center">
          <PackageOpen size={30} className="mx-auto text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-slate-800">
            Tidak ada pesanan di tab ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pesanan yang sesuai filter akan tampil otomatis di sini.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Compact Table */}
          <div className="hidden overflow-hidden rounded-xl border border-[#E2E8F0] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode &amp; Layanan</th>
                    <th className="px-4 py-3">Pelanggan &amp; Jadwal Jemput</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {visibleRows.map((row) => {
                    const isExpress = isExpressService(row.service_name);
                    const pickupToday = isTodayJakarta(row.pickup_at);
                    const needsWeigh = row.price_quote_status === "MENUNGGU_TIMBANG";
                    const waitingApproval = row.price_quote_status === "MENUNGGU_PERSETUJUAN";
                    const isEstimated = isEstimatedOrderPrice(row);

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors hover:bg-slate-50/70 ${
                          isExpress ? "bg-orange-50/20" : ""
                        }`}
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <OrderCodeChip code={row.order_code} />
                            {isExpress && <ExpressBadge />}
                          </div>
                          <p className="mt-1 text-xs font-medium text-slate-700">
                            {row.service_name}
                            <span className="text-slate-400">
                              {" "}
                              · {row.order_type === "KILOAN" ? "Kiloan" : "Satuan"}
                            </span>
                          </p>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-900">
                              {row.customer_name || "Pelanggan"}
                            </span>
                            {pickupToday && <PickupTodayBadge />}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">{row.contact_phone}</p>
                          {row.pickup_at && (
                            <p className="mt-0.5 text-xs text-slate-600">
                              Jemput: {formatPickupWindow(row.pickup_at)}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <WorkStatusBadge status={row.process_status} />
                            <QuoteStatusBadge status={row.price_quote_status} />
                          </div>
                          {canManageAll && row.capacity_approval_status === "PENDING" && (
                            <p className="mt-1 text-[11px] font-semibold text-amber-700">
                              Perlu persetujuan kuota
                            </p>
                          )}
                        </td>

                        <td className="tabular-nums px-4 py-3 text-right align-top">
                          <div className="flex flex-col items-end gap-1">
                            {row.total_price === null ? (
                              <span className="text-xs italic text-slate-400">Menunggu timbang</span>
                            ) : (
                              <div>
                                <p
                                  className={
                                    isEstimated
                                      ? "font-semibold text-slate-500"
                                      : "font-bold text-slate-900"
                                  }
                                >
                                  {isEstimated
                                    ? `Est. ${formatRupiah(Number(row.total_price))}`
                                    : formatRupiah(Number(row.total_price))}
                                </p>
                                {row.weight_kg !== null && (
                                  <p className="text-xs text-slate-500">
                                    {Number(row.weight_kg).toLocaleString("id-ID")} kg
                                  </p>
                                )}
                              </div>
                            )}
                            <PaymentStatusBadge status={row.payment_status} />
                          </div>
                        </td>

                        <td className="px-4 py-3 text-right align-top">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {needsWeigh && row.order_type === "KILOAN" && (
                              <button
                                type="button"
                                onClick={() => openWeighForRow(row)}
                                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-500 px-3 text-xs font-bold text-white transition-colors hover:bg-brand-600"
                              >
                                <Scale size={14} aria-hidden="true" />
                                Timbang &amp; Kirim Harga
                              </button>
                            )}
                            {waitingApproval && row.order_type === "KILOAN" && (
                              <button
                                type="button"
                                onClick={() => openWeighForRow(row)}
                                className="min-h-9 cursor-pointer whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                              >
                                Ubah Berat
                              </button>
                            )}
                            {!needsWeigh && row.payment_status === "UNPAID" && row.total_price !== null && (
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => void patchOrder(row.id, { paymentStatus: "PAID" })}
                                className="inline-flex min-h-9 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                              >
                                <Check size={13} aria-hidden="true" />
                                Lunas
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailOrder(row)}
                              className="min-h-9 cursor-pointer whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Kelola
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Compact Cards */}
          <div className="space-y-2.5 md:hidden">
            {visibleRows.map((row) => {
              const isExpress = isExpressService(row.service_name);
              const pickupToday = isTodayJakarta(row.pickup_at);
              const needsWeigh = row.price_quote_status === "MENUNGGU_TIMBANG";
              const waitingApproval = row.price_quote_status === "MENUNGGU_PERSETUJUAN";
              const isEstimated = isEstimatedOrderPrice(row);

              return (
                <div
                  key={row.id}
                  className={`rounded-xl border bg-white p-3.5 ${
                    isExpress ? "border-orange-200" : "border-[#E2E8F0]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderCodeChip code={row.order_code} />
                        {isExpress && <ExpressBadge />}
                        {pickupToday && <PickupTodayBadge />}
                      </div>
                      <p className="mt-1.5 truncate text-sm font-bold text-slate-900">
                        {row.customer_name || "Pelanggan"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.service_name} · {row.order_type === "KILOAN" ? "Kiloan" : "Satuan"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                      <p
                        className={`tabular-nums text-sm ${
                          isEstimated
                            ? "font-semibold text-slate-500"
                            : "font-extrabold text-slate-900"
                        }`}
                      >
                        {row.total_price === null
                          ? "—"
                          : isEstimated
                            ? `Est. ${formatRupiah(Number(row.total_price))}`
                            : formatRupiah(Number(row.total_price))}
                      </p>
                      {row.weight_kg !== null && (
                        <p className="tabular-nums text-[11px] text-slate-500">
                          {Number(row.weight_kg).toLocaleString("id-ID")} kg
                        </p>
                      )}
                      <PaymentStatusBadge status={row.payment_status} />
                    </div>
                  </div>

                  {row.pickup_at && (
                    <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                      Jemput: {formatPickupWindow(row.pickup_at)}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <WorkStatusBadge status={row.process_status} />
                    <QuoteStatusBadge status={row.price_quote_status} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                    {needsWeigh && row.order_type === "KILOAN" && (
                      <button
                        type="button"
                        onClick={() => openWeighForRow(row)}
                        className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-3 text-xs font-bold text-white hover:bg-brand-600"
                      >
                        <Scale size={14} aria-hidden="true" />
                        Timbang &amp; Kirim Harga
                      </button>
                    )}
                    {waitingApproval && row.order_type === "KILOAN" && (
                      <button
                        type="button"
                        onClick={() => openWeighForRow(row)}
                        className="min-h-10 flex-1 cursor-pointer rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700"
                      >
                        Ubah Timbangan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailOrder(row)}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ClipboardList size={14} aria-hidden="true" />
                      Kelola
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Pagination for adminOrders-backed tabs */}
      {(activeTab === "in_progress" || activeTab === "done" || activeTab === "all") && (
        <div className="flex items-center justify-between gap-3 pt-1 text-xs text-slate-500">
          <span className="tabular-nums">
            Halaman {page} · {visibleRows.length} pesanan ditampilkan
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((v) => v - 1)}
              className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={!hasMore || loading}
              onClick={() => setPage((v) => v + 1)}
              className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}

      {/* Weight Input Drawer */}
      <WeightDrawer
        order={weighOrder}
        services={services.map((s) => ({ id: s.id, name: s.name, pricePerKg: s.pricePerKg }))}
        onClose={() => setWeighOrder(null)}
        onSubmit={submitQuote}
      />

      {/* Order Detail Drawer */}
      <OrderDetailDrawer
        order={detailOrder}
        canManageAll={canManageAll}
        onClose={() => setDetailOrder(null)}
        onPatch={patchOrder}
        onArchive={canManageAll ? archiveOrder : undefined}
        onOpenWeigh={openWeighForRow}
      />
    </div>
  );
}
