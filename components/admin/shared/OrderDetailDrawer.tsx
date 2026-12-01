"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Phone, X } from "@/lib/icons";
import { OrderCodeChip } from "@/components/admin/shared/OrderCodeChip";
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
import { formatRupiah } from "@/lib/utils/format";
import { formatPickupWindow } from "@/lib/utils/pickup-schedule";

export type ManageableOrder = {
  id: string;
  order_code: string;
  customer_name: string | null;
  customer_message: string | null;
  contact_phone: string;
  pickup_address: string;
  pickup_latitude?: number | null;
  pickup_longitude?: number | null;
  order_type: "KILOAN" | "SATUAN";
  service_id: string | null;
  service_name: string;
  weight_kg: number | null;
  total_price: number | null;
  membership_discount_percent: number;
  membership_discount_amount: number;
  process_status: ProcessStatus;
  payment_status: "UNPAID" | "PAID";
  price_quote_status?: string | null;
  capacity_approval_status: "NOT_REQUIRED" | "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
  pickup_at: string | null;
  archived_at: string | null;
  notes: string | null;
};

export function OrderDetailDrawer({
  order,
  canManageAll,
  onClose,
  onPatch,
  onArchive,
  onOpenWeigh,
}: {
  order: ManageableOrder | null;
  canManageAll: boolean;
  onClose: () => void;
  onPatch: (id: string, payload: Record<string, unknown>) => Promise<void>;
  onArchive?: (id: string) => Promise<void>;
  onOpenWeigh?: (order: ManageableOrder) => void;
}) {
  const [customerMessage, setCustomerMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!order) return;
    setCustomerMessage(order.customer_message ?? "");
    setError("");
  }, [order]);

  if (!order) return null;

  const isExpress = isExpressService(order.service_name);
  const pickupToday = isTodayJakarta(order.pickup_at);
  const waPhone = order.contact_phone.replace(/\D/g, "").replace(/^0/, "62");
  const canWeigh = order.order_type === "KILOAN" && (order.price_quote_status === "MENUNGGU_TIMBANG" || order.price_quote_status === "MENUNGGU_PERSETUJUAN");

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Perubahan gagal disimpan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 backdrop-blur-[1px] sm:items-stretch"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-detail-title"
    >
      <div
        className="flex max-h-[92vh] w-full flex-col rounded-t-2xl border-t border-[#E2E8F0] bg-white sm:max-h-none sm:max-w-lg sm:rounded-none sm:border-t-0 sm:border-l"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <OrderCodeChip code={order.order_code} />
              <span className="text-xs font-medium text-slate-500">
                {order.order_type === "KILOAN" ? "Kiloan" : "Satuan"}
              </span>
              {isExpress && <ExpressBadge />}
              {pickupToday && <PickupTodayBadge />}
            </div>
            <h2 id="order-detail-title" className="mt-1.5 truncate text-base font-bold text-slate-900">
              {order.customer_name || "Pelanggan"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pesanan"
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Status summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <WorkStatusBadge status={order.process_status} />
              <PaymentStatusBadge status={order.payment_status} />
              <QuoteStatusBadge status={order.price_quote_status} />
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">
                {order.weight_kg !== null ? `${Number(order.weight_kg).toLocaleString("id-ID")} kg · ` : ""}
                {order.service_name}
              </p>
              <p
                className={`tabular-nums text-lg ${
                  isEstimatedOrderPrice(order)
                    ? "font-semibold text-slate-500"
                    : "font-extrabold text-slate-900"
                }`}
              >
                {order.total_price === null
                  ? "Belum ditimbang"
                  : isEstimatedOrderPrice(order)
                    ? `Est. ${formatRupiah(Number(order.total_price))}`
                    : formatRupiah(Number(order.total_price))}
              </p>
              {order.membership_discount_amount > 0 && (
                <p className="mt-1 text-xs font-semibold text-emerald-700">
                    Diskon membership ({order.membership_discount_percent}%): -{formatRupiah(order.membership_discount_amount)}
                </p>
              )}
            </div>
          </div>

          {canWeigh && onOpenWeigh && !order.archived_at && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWeigh(order);
              }}
              className="min-h-11 w-full cursor-pointer rounded-xl bg-brand-500 px-4 text-sm font-bold text-white transition-colors hover:bg-brand-600"
            >
              Timbang &amp; Kirim Harga
            </button>
          )}

          {/* Capacity approval banner */}
          {canManageAll && order.capacity_approval_status === "PENDING" && !order.archived_at && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <p className="text-sm font-semibold text-amber-900">Menunggu persetujuan kuota harian</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => onPatch(order.id, { approvalStatus: "APPROVED" }))}
                  className="min-h-9 cursor-pointer rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => onPatch(order.id, { approvalStatus: "REJECTED" }))}
                  className="min-h-9 cursor-pointer rounded-lg border border-amber-300 bg-white px-3 text-xs font-bold text-amber-900 disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          )}

          {/* Customer & Pickup info */}
          <div className="space-y-2 rounded-xl border border-[#E2E8F0] p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Kontak</span>
              <div className="flex items-center gap-2">
                <span className="tabular-nums font-medium text-slate-900">{order.contact_phone}</span>
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Phone size={12} />
                  WA
                </a>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-2">
              <span className="text-xs font-medium text-slate-500">Alamat jemput</span>
              <p className="mt-0.5 text-slate-800">{order.pickup_address}</p>
              {order.pickup_latitude != null && order.pickup_longitude != null && (
                <a
                  href={`https://maps.google.com/?q=${order.pickup_latitude},${order.pickup_longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-9 items-center rounded-lg bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  Buka titik jemput di peta
                </a>
              )}
            </div>
            {order.pickup_at && (
              <div className="border-t border-slate-100 pt-2">
                <span className="text-xs font-medium text-slate-500">Jadwal jemput</span>
                <p className="mt-0.5 font-medium text-slate-800">{formatPickupWindow(order.pickup_at)}</p>
              </div>
            )}
            {order.notes && (
              <div className="border-t border-slate-100 pt-2">
                <span className="text-xs font-medium text-slate-500">Catatan pelanggan</span>
                <p className="mt-0.5 text-slate-800">{order.notes}</p>
              </div>
            )}
          </div>

          {/* Process & Payment controls */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="detail-process-status" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Status pengerjaan
              </label>
              <select
                id="detail-process-status"
                value={order.process_status}
                disabled={busy || Boolean(order.archived_at) || (!canManageAll && order.capacity_approval_status === "PENDING")}
                onChange={(e) => void runAction(() => onPatch(order.id, { processStatus: e.target.value }))}
                className="mt-1.5 min-h-11 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-slate-900 disabled:opacity-50"
              >
                {Object.entries(PROCESS_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {!canManageAll && order.capacity_approval_status === "PENDING" && (
                <p className="mt-1 text-xs text-amber-700">Menunggu persetujuan kuota oleh admin.</p>
              )}
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pembayaran
              </span>
              <button
                type="button"
                disabled={busy || Boolean(order.archived_at)}
                onClick={() =>
                  void runAction(() =>
                    onPatch(order.id, { paymentStatus: order.payment_status === "PAID" ? "UNPAID" : "PAID" }),
                  )
                }
                className={`mt-1.5 min-h-11 w-full cursor-pointer rounded-xl border px-3 text-sm font-bold transition-colors disabled:opacity-50 ${
                  order.payment_status === "PAID"
                    ? "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
                    : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                {order.payment_status === "PAID" ? "Batalkan Status Lunas" : "Tandai Lunas (Tunai)"}
              </button>
            </div>
          </div>

          {/* Customer message */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(() => onPatch(order.id, { customerMessage }));
            }}
            className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-3.5"
          >
            <label htmlFor={`detail-msg-${order.id}`} className="block text-sm font-semibold text-slate-800">
              Pesan untuk pelanggan
            </label>
            <textarea
              id={`detail-msg-${order.id}`}
              value={customerMessage}
              maxLength={500}
              rows={3}
              onChange={(e) => setCustomerMessage(e.target.value)}
              placeholder="Contoh: Pesanan sedang dicuci dan diperkirakan selesai besok."
              className="mt-2 w-full resize-y rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">{customerMessage.length}/500 karakter</span>
              <button
                type="submit"
                disabled={busy || customerMessage.trim() === (order.customer_message ?? "")}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 text-xs font-bold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy && <LoaderCircle size={13} className="animate-spin" />}
                Simpan Pesan
              </button>
            </div>
          </form>

          {canManageAll && onArchive && !order.archived_at && (
            <div className="border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Arsipkan dan batalkan pesanan ini? Riwayat tetap disimpan.")) {
                    void runAction(async () => {
                      await onArchive(order.id);
                      onClose();
                    });
                  }
                }}
                className="min-h-10 w-full cursor-pointer rounded-xl border border-rose-200 bg-rose-50/60 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                Arsipkan Pesanan
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
