"use client";

import { useEffect, useState } from "react";
import { Check, LoaderCircle, Scale, X } from "@/lib/icons";
import { OrderCodeChip } from "@/components/admin/shared/OrderCodeChip";
import { formatRupiah } from "@/lib/utils/format";

export type WeighableOrder = {
  id: string;
  code: string;
  customerName: string;
  phone?: string;
  serviceId: string | null;
  serviceName?: string;
  weightKg: number | null;
};

export type WeighServiceOption = {
  id: string;
  name: string;
  pricePerKg: number;
};

export function normalizeDecimalInput(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return NaN;
  const parsed = Number(cleaned);
  return parsed;
}

export function WeightDrawer({
  order,
  services,
  onClose,
  onSubmit,
}: {
  order: WeighableOrder | null;
  services: WeighServiceOption[];
  onClose: () => void;
  onSubmit: (orderId: string, weightKg: number, serviceId: string) => Promise<void>;
}) {
  const [weightInput, setWeightInput] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!order) return;
    setWeightInput(order.weightKg !== null ? String(order.weightKg).replace(".", ",") : "");
    setServiceId(order.serviceId ?? services[0]?.id ?? "");
    setError("");
  }, [order, services]);

  if (!order) return null;

  const parsedWeight = normalizeDecimalInput(weightInput);
  const weightValid = Number.isFinite(parsedWeight) && parsedWeight > 0 && parsedWeight <= 200;
  const selectedService = services.find((s) => s.id === serviceId) ?? services[0];
  const roundedWeight = weightValid ? Math.round(parsedWeight * 100) / 100 : null;
  const previewTotal =
    selectedService && roundedWeight !== null
      ? Math.round(roundedWeight * selectedService.pricePerKg)
      : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!order) return;
    if (!weightValid || roundedWeight === null) {
      setError("Masukkan berat valid antara 0,1 kg hingga 200 kg (boleh pakai koma atau titik).");
      return;
    }
    if (!selectedService) {
      setError("Pilih metode layanan terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(order.id, roundedWeight, selectedService.id);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Penawaran belum dapat dikirim.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 backdrop-blur-[1px] sm:items-stretch"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="weight-drawer-title"
    >
      <div
        className="flex max-h-[92vh] w-full flex-col rounded-t-2xl border-t border-[#E2E8F0] bg-white sm:max-h-none sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Scale size={18} />
            </span>
            <div>
              <h2 id="weight-drawer-title" className="text-base font-bold text-slate-900">
                Timbang &amp; Kirim Harga
              </h2>
              <p className="text-xs text-slate-500">Hitung total berdasarkan berat aktual</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel timbang"
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col justify-between overflow-y-auto p-5">
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <OrderCodeChip code={order.code} />
                <span className="text-xs font-medium text-slate-500">Kiloan</span>
              </div>
              <p className="mt-2 font-semibold text-slate-900">{order.customerName}</p>
              {order.phone && <p className="text-xs text-slate-500">{order.phone}</p>}
            </div>

            <div>
              <label htmlFor="drawer-weight-input" className="block text-sm font-semibold text-slate-800">
                Berat aktual (kg)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="drawer-weight-input"
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={weightInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (/^[0-9]*[.,]?[0-9]*$/.test(next)) {
                      setWeightInput(next);
                      setError("");
                    }
                  }}
                  placeholder="Contoh: 3,5 atau 3.5"
                  className="tabular-nums min-h-11 w-full rounded-xl border border-[#E2E8F0] bg-white pr-12 pl-3.5 text-base font-semibold text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-medium text-slate-400">
                  kg
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Mendukung koma (,) atau titik (.). Maksimal 200 kg.
              </p>
            </div>

            <div>
              <label htmlFor="drawer-service-select" className="block text-sm font-semibold text-slate-800">
                Metode layanan
              </label>
              <select
                id="drawer-service-select"
                value={selectedService?.id ?? ""}
                onChange={(e) => setServiceId(e.target.value)}
                className="mt-1.5 min-h-11 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              >
                {services.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.name} · {formatRupiah(svc.pricePerKg)}/kg
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Berat terhitung</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {roundedWeight !== null ? `${roundedWeight.toLocaleString("id-ID")} kg` : "—"}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                <span>Tarif layanan</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {selectedService ? `${formatRupiah(selectedService.pricePerKg)}/kg` : "—"}
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between border-t border-brand-200/70 pt-3">
                <span className="text-sm font-semibold text-slate-800">Estimasi total</span>
                <span className="tabular-nums text-xl font-extrabold text-brand-700">
                  {previewTotal !== null ? formatRupiah(previewTotal) : "Rp 0"}
                </span>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </p>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2.5 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-11 flex-1 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || !weightValid || !selectedService}
              className="inline-flex min-h-11 flex-[1.5] cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-bold text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}
              {submitting ? "Mengirim…" : "Kirim Penawaran"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
