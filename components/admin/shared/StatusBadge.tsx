"use client";

import { CalendarDays, Zap } from "@/lib/icons";

export type ProcessStatus =
  | "MENUNGGU"
  | "DITERIMA"
  | "DIPROSES"
  | "DICUCI"
  | "DISETRIKA"
  | "SIAP_DIAMBIL"
  | "SELESAI"
  | "DIBATALKAN";

export const PROCESS_STATUS_LABELS: Record<ProcessStatus, string> = {
  MENUNGGU: "Menunggu",
  DITERIMA: "Diterima",
  DIPROSES: "Diproses",
  DICUCI: "Sedang dicuci",
  DISETRIKA: "Disetrika",
  SIAP_DIAMBIL: "Siap diambil",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

const WORK_STATUS_CLASSES: Record<ProcessStatus, string> = {
  MENUNGGU: "bg-slate-100 text-slate-700 border-slate-200",
  DITERIMA: "bg-sky-50 text-sky-700 border-sky-200",
  DIPROSES: "bg-amber-50 text-amber-700 border-amber-200",
  DICUCI: "bg-cyan-50 text-cyan-700 border-cyan-200",
  DISETRIKA: "bg-violet-50 text-violet-700 border-violet-200",
  SIAP_DIAMBIL: "bg-teal-50 text-teal-700 border-teal-200",
  SELESAI: "bg-emerald-50 text-emerald-800 border-emerald-200",
  DIBATALKAN: "bg-rose-50 text-rose-700 border-rose-200",
};

export function isExpressService(serviceName?: string | null): boolean {
  if (!serviceName) return false;
  const normalized = serviceName.toLowerCase();
  return normalized.includes("kilat") || normalized.includes("express");
}

export function isTodayJakarta(isoDate?: string | null): boolean {
  if (!isoDate) return false;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return false;
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date(ts)) === fmt.format(new Date());
}

export function isEstimatedOrderPrice(order: {
  order_type?: string | null;
  price_quote_status?: string | null;
  total_price?: number | null;
}): boolean {
  if (order.total_price === null || order.total_price === undefined) return false;
  return (
    order.price_quote_status === "MENUNGGU_TIMBANG" ||
    order.price_quote_status === "MENUNGGU_PERSETUJUAN"
  );
}

export function WorkStatusBadge({ status }: { status: ProcessStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${WORK_STATUS_CLASSES[status] ?? "bg-slate-100 text-slate-700 border-slate-200"}`}
    >
      {PROCESS_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: "PAID" | "UNPAID" }) {
  const paid = status === "PAID";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${paid ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${paid ? "bg-emerald-500" : "bg-rose-500"}`} />
      {paid ? "Lunas" : "Belum Bayar"}
    </span>
  );
}

export function ExpressBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-bold leading-tight text-orange-700">
      <Zap size={11} weight="fill" aria-hidden="true" />
      Kilat
    </span>
  );
}

export function PickupTodayBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold leading-tight text-blue-700">
      <CalendarDays size={11} aria-hidden="true" />
      Jemput Hari Ini
    </span>
  );
}

export function QuoteStatusBadge({ status }: { status?: string | null }) {
  if (status === "MENUNGGU_TIMBANG") {
    return (
      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold leading-tight text-amber-800">
        Perlu Ditimbang
      </span>
    );
  }
  if (status === "MENUNGGU_PERSETUJUAN") {
    return (
      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold leading-tight text-indigo-700">
        Tunggu Persetujuan
      </span>
    );
  }
  return null;
}
