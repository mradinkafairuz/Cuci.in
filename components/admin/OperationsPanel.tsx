"use client";

import { CheckCircle2, LoaderCircle } from "@/lib/icons";
import { ToggleSwitch } from "@/components/admin/shared/ToggleSwitch";

export type DayKey =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type BusinessHours = Record<DayKey, { open: string; close: string; closed: boolean }>;

export type BusinessSettingsDraft = {
  daily_capacity_kg: number;
  is_accepting_orders: boolean;
  business_hours: BusinessHours;
};

const DAY_LABELS: Record<DayKey, string> = {
  monday: "Senin",
  tuesday: "Selasa",
  wednesday: "Rabu",
  thursday: "Kamis",
  friday: "Jumat",
  saturday: "Sabtu",
  sunday: "Minggu",
};

export function OperationsPanel({
  settings,
  usedTodayKg,
  onChange,
  dirty = false,
  saving = false,
  onSave,
}: {
  settings: BusinessSettingsDraft;
  usedTodayKg: number;
  onChange: (next: BusinessSettingsDraft) => void;
  dirty?: boolean;
  saving?: boolean;
  onSave?: () => void;
}) {
  const capacity = Math.max(1, Number(settings.daily_capacity_kg) || 1);
  const usedPercent = Math.min(100, Math.round((usedTodayKg / capacity) * 100));

  function updateHours(day: DayKey, update: Partial<BusinessHours[DayKey]>) {
    onChange({
      ...settings,
      business_hours: {
        ...settings.business_hours,
        [day]: { ...settings.business_hours[day], ...update },
      },
    });
  }

  function applyMondayToWeekdays() {
    const mondayHours = settings.business_hours.monday;
    const weekdays: DayKey[] = ["tuesday", "wednesday", "thursday", "friday"];
    const nextHours = { ...settings.business_hours };
    for (const day of weekdays) {
      nextHours[day] = { ...mondayHours };
    }
    onChange({ ...settings, business_hours: nextHours });
  }

  const openDaysCount = Object.values(settings.business_hours).filter((d) => !d.closed).length;

  return (
    <div className="space-y-4">
      {/* Subtle Save Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 sm:text-sm">
          <CheckCircle2
            size={16}
            className={dirty ? "text-amber-500" : "text-emerald-600"}
            aria-hidden="true"
          />
          {dirty ? (
            <span className="font-medium text-amber-800">
              Ada perubahan pengaturan yang belum disimpan.
            </span>
          ) : (
            <span>
              Semua pengaturan tersimpan. Ubah kuota atau jam operasional lalu klik{" "}
              <strong className="font-semibold text-slate-800">Simpan Perubahan</strong>.
            </span>
          )}
        </div>
        {onSave && (
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={onSave}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            {saving && <LoaderCircle size={13} className="animate-spin" />}
            {saving ? "Menyimpan…" : "Simpan Perubahan"}
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Kolom Kiri: Kuota Harian Kiloan */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Kuota Harian Kiloan</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Kendalikan kapasitas timbang harian dan status penerimaan order.
              </p>
            </div>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                settings.is_accepting_orders
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {settings.is_accepting_orders ? "Menerima Pesanan" : "Dijeda"}
            </span>
          </div>

          {/* Visual usage bar today */}
          <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Pemakaian hari ini</span>
              <span className="tabular-nums font-bold text-slate-900">
                {usedTodayKg.toLocaleString("id-ID")} / {capacity.toLocaleString("id-ID")} kg (
                {usedPercent}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  usedPercent >= 90
                    ? "bg-rose-500"
                    : usedPercent >= 70
                      ? "bg-amber-400"
                      : "bg-brand-500"
                }`}
                style={{ width: `${usedPercent}%` }}
              />
            </div>
          </div>

          {/* Input batas kuota */}
          <div className="mt-5">
            <label
              htmlFor="daily-capacity-input"
              className="block text-sm font-semibold text-slate-800"
            >
              Batas kuota harian (kg/hari)
            </label>
            <input
              id="daily-capacity-input"
              type="number"
              min="1"
              max="100000"
              step="1"
              value={settings.daily_capacity_kg}
              onChange={(e) =>
                onChange({
                  ...settings,
                  daily_capacity_kg: Number(e.target.value),
                })
              }
              className="tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {/* Large Toggle Switch: Terima Pesanan Baru */}
          <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4">
            <div>
              <p className="text-sm font-bold text-slate-900">Terima Pesanan Baru</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {settings.is_accepting_orders
                  ? "Pelanggan dapat membuat pesanan kiloan & satuan baru."
                  : "Form pemesanan baru ditutup sementara untuk pelanggan."}
              </p>
            </div>
            <ToggleSwitch
              size="lg"
              checked={settings.is_accepting_orders}
              onChange={(checked) => onChange({ ...settings, is_accepting_orders: checked })}
              label=""
            />
          </div>
        </section>

        {/* Kolom Kanan: Jam Operasional 7 baris */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Jam Operasional</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {openDaysCount} hari buka · Waktu Indonesia Barat (WIB)
              </p>
            </div>
            <button
              type="button"
              onClick={applyMondayToWeekdays}
              className="min-h-9 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700"
            >
              Terapkan jam Senin ke Hari Kerja (Sen–Jum)
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Hari</th>
                  <th className="px-3 py-2.5">Jam Buka</th>
                  <th className="px-3 py-2.5">Jam Tutup</th>
                  <th className="px-3 py-2.5">Buka / Tutup</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {(Object.keys(DAY_LABELS) as DayKey[]).map((day) => {
                  const hours = settings.business_hours[day];
                  const isOpen = !hours.closed;
                  return (
                    <tr key={day} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 text-xs font-semibold text-slate-900 sm:text-sm">
                        {DAY_LABELS[day]}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          aria-label={`${DAY_LABELS[day]} jam buka`}
                          type="time"
                          value={hours.open}
                          disabled={!isOpen}
                          onChange={(e) => updateHours(day, { open: e.target.value })}
                          className="tabular-nums min-h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-slate-800 disabled:bg-slate-50 disabled:opacity-45 sm:text-sm"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          aria-label={`${DAY_LABELS[day]} jam tutup`}
                          type="time"
                          value={hours.close}
                          disabled={!isOpen}
                          onChange={(e) => updateHours(day, { close: e.target.value })}
                          className="tabular-nums min-h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-slate-800 disabled:bg-slate-50 disabled:opacity-45 sm:text-sm"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <ToggleSwitch
                          checked={isOpen}
                          onChange={(openNext) => updateHours(day, { closed: !openNext })}
                          label={isOpen ? "Buka" : "Tutup"}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
