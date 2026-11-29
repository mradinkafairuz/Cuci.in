"use client";

import { useMemo, useState } from "react";
import { Plus, Search, WashingMachine, X } from "@/lib/icons";
import { ToggleSwitch } from "@/components/admin/shared/ToggleSwitch";
import { formatRupiah } from "@/lib/utils/format";

export type Service = {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  price_per_kg: number;
  estimated_days: number;
  is_active: boolean;
  created_at: string;
};

export type LaundryItem = {
  id: string;
  name: string;
  slug: string;
  price: number;
  is_active: boolean;
  created_at: string;
};

export type Equipment = {
  id: string;
  name: string;
  description: string | null;
  price: number | null;
  price_unit: "hari" | "minggu" | "bulan" | null;
  quantity_available: number;
  is_active: boolean;
  created_at: string;
};

type ServiceSubTab = "kiloan" | "satuan" | "sewa";

type ModalTarget =
  | { kind: "service"; entry?: Service }
  | { kind: "item"; entry?: LaundryItem }
  | { kind: "equipment"; entry?: Equipment }
  | null;

export function ServicesPanel({
  services,
  items,
  equipment,
  loading = false,
  onSave,
}: {
  services: Service[];
  items: LaundryItem[];
  equipment: Equipment[];
  loading?: boolean;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [subTab, setSubTab] = useState<ServiceSubTab>("kiloan");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalTarget>(null);

  const needle = search.trim().toLowerCase();

  const filteredServices = useMemo(
    () =>
      services.filter(
        (s) =>
          !needle ||
          s.name.toLowerCase().includes(needle) ||
          (s.description ?? "").toLowerCase().includes(needle),
      ),
    [needle, services],
  );

  const filteredItems = useMemo(
    () => items.filter((i) => !needle || i.name.toLowerCase().includes(needle)),
    [items, needle],
  );

  const filteredEquipment = useMemo(
    () =>
      equipment.filter(
        (e) =>
          !needle ||
          e.name.toLowerCase().includes(needle) ||
          (e.description ?? "").toLowerCase().includes(needle),
      ),
    [equipment, needle],
  );

  const zeroStockActiveCount = useMemo(
    () => equipment.filter((e) => e.quantity_available === 0 && e.is_active).length,
    [equipment],
  );
  const zeroStockCount = useMemo(
    () => equipment.filter((e) => e.quantity_available === 0).length,
    [equipment],
  );

  const tabs: { id: ServiceSubTab; label: string; count: number; alert?: boolean }[] = [
    { id: "kiloan", label: "Layanan Kiloan", count: services.length },
    { id: "satuan", label: "Cuci Satuan", count: items.length },
    { id: "sewa", label: "Sewa Alat", count: equipment.length, alert: zeroStockActiveCount > 0 },
  ];

  const addButtonLabel =
    subTab === "kiloan"
      ? "Tambah Layanan"
      : subTab === "satuan"
        ? "Tambah Jenis Cucian"
        : "Tambah Alat";

  function openAddModal() {
    if (subTab === "kiloan") setModal({ kind: "service" });
    else if (subTab === "satuan") setModal({ kind: "item" });
    else setModal({ kind: "equipment" });
  }

  return (
    <div className="space-y-4">
      {/* Sub-Tabs + Search + Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex gap-1 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-slate-50 p-1"
          role="tablist"
          aria-label="Kategori layanan dan harga"
        >
          {tabs.map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setSearch("");
                }}
                className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    active ? "bg-brand-50 text-brand-700" : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  {t.count}
                </span>
                {t.alert && (
                  <span
                    className="size-2 rounded-full bg-rose-500"
                    title="Ada alat aktif dengan stok 0"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari layanan atau alat..."
              aria-label="Cari layanan atau alat"
              className="min-h-10 rounded-xl border border-[#E2E8F0] bg-white pr-3 pl-8 text-sm text-slate-900 outline-none focus:border-brand-500"
            />
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-600 sm:text-sm"
          >
            <Plus size={16} aria-hidden="true" />
            {addButtonLabel}
          </button>
        </div>
      </div>

      {/* Warning banner on Sewa Alat if stok 0 */}
      {subTab === "sewa" && zeroStockCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 sm:text-sm">
          Perhatian: terdapat <strong className="tabular-nums">{zeroStockCount}</strong> alat dengan{" "}
          <strong>Stok 0</strong> ({zeroStockActiveCount} masih ditampilkan ke pelanggan).
        </div>
      )}

      {/* Table Surface */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            {subTab === "kiloan" && (
              <table className="w-full table-fixed text-left text-sm min-w-[640px]">
                <thead className="border-b border-[#E2E8F0] bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-[40%] px-4 py-3">Nama Layanan</th>
                    <th className="w-[18%] px-4 py-3">Harga</th>
                    <th className="w-[12%] px-4 py-3">Estimasi</th>
                    <th className="w-[18%] px-4 py-3">Status</th>
                    <th className="w-[12%] px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredServices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center">
                        <WashingMachine size={28} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-sm font-semibold text-slate-700">
                          Tidak ada layanan kiloan ditemukan
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredServices.map((service) => (
                      <tr key={service.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{service.name}</p>
                          {service.description && (
                            <p className="mt-0.5 max-w-md truncate text-xs text-slate-500">
                              {service.description}
                            </p>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-3 font-semibold text-slate-900">
                          {formatRupiah(service.price_per_kg)}/kg
                        </td>
                        <td className="tabular-nums px-4 py-3 text-xs text-slate-600">
                          {service.estimated_days} hari
                        </td>
                        <td className="px-4 py-3">
                          <ToggleSwitch
                            checked={service.is_active}
                            onChange={(checked) =>
                              onSave({
                                kind: "service",
                                id: service.id,
                                name: service.name,
                                description: service.description ?? "",
                                pricePerKg: service.price_per_kg,
                                estimatedDays: service.estimated_days,
                                isActive: checked,
                              })
                            }
                            label={service.is_active ? "Aktif" : "Nonaktif"}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setModal({ kind: "service", entry: service })}
                            className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {subTab === "satuan" && (
              <table className="w-full table-fixed text-left text-sm min-w-[560px]">
                <thead className="border-b border-[#E2E8F0] bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-[46%] px-4 py-3">Nama Layanan</th>
                    <th className="w-[22%] px-4 py-3">Harga</th>
                    <th className="w-[20%] px-4 py-3">Status</th>
                    <th className="w-[12%] px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center">
                        <WashingMachine size={28} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-sm font-semibold text-slate-700">
                          Tidak ada item cuci satuan ditemukan
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-900">{item.name}</td>
                        <td className="tabular-nums px-4 py-3 font-semibold text-slate-900">
                          {formatRupiah(item.price)}/item
                        </td>
                        <td className="px-4 py-3">
                          <ToggleSwitch
                            checked={item.is_active}
                            onChange={(checked) =>
                              onSave({
                                kind: "item",
                                id: item.id,
                                name: item.name,
                                price: item.price,
                                isActive: checked,
                              })
                            }
                            label={item.is_active ? "Aktif" : "Nonaktif"}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setModal({ kind: "item", entry: item })}
                            className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {subTab === "sewa" && (
              <table className="w-full table-fixed text-left text-sm min-w-[680px]">
                <thead className="border-b border-[#E2E8F0] bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-[36%] px-4 py-3">Nama Alat</th>
                    <th className="w-[18%] px-4 py-3">Harga</th>
                    <th className="w-[16%] px-4 py-3">Stok</th>
                    <th className="w-[18%] px-4 py-3">Status</th>
                    <th className="w-[12%] px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredEquipment.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center">
                        <WashingMachine size={28} className="mx-auto text-slate-300" />
                        <p className="mt-2 text-sm font-semibold text-slate-700">
                          Belum ada alat sewa di katalog
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredEquipment.map((eq) => (
                      <tr key={eq.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{eq.name}</p>
                          {eq.description && (
                            <p className="mt-0.5 max-w-md truncate text-xs text-slate-500">
                              {eq.description}
                            </p>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-3 font-semibold text-slate-900">
                          {eq.price !== null
                            ? `${formatRupiah(eq.price)}/${eq.price_unit ?? "hari"}`
                            : <span className="text-xs font-normal text-slate-400">Konfirmasi</span>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`tabular-nums font-bold ${
                                eq.quantity_available === 0 ? "text-rose-600" : "text-slate-900"
                              }`}
                            >
                              {eq.quantity_available}
                            </span>
                            {eq.quantity_available === 0 && (
                              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                Stok 0
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <ToggleSwitch
                            checked={eq.is_active}
                            onChange={(checked) =>
                              onSave({
                                kind: "equipment",
                                id: eq.id,
                                name: eq.name,
                                description: eq.description ?? "",
                                price: eq.price,
                                priceUnit: eq.price_unit,
                                quantityAvailable: eq.quantity_available,
                                isActive: checked,
                              })
                            }
                            label={eq.is_active ? "Tampil" : "Nonaktif"}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setModal({ kind: "equipment", entry: eq })}
                            className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modal && (
        <CatalogEditModal
          modal={modal}
          onClose={() => setModal(null)}
          onSubmit={(payload) => {
            onSave(payload);
            setModal(null);
          }}
        />
      )}
    </div>
  );
}

function CatalogEditModal({
  modal,
  onClose,
  onSubmit,
}: {
  modal: NonNullable<ModalTarget>;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => void;
}) {
  const isEdit = Boolean(modal.entry);
  const title =
    modal.kind === "service"
      ? isEdit
        ? "Edit Layanan Kiloan"
        : "Tambah Layanan Kiloan"
      : modal.kind === "item"
        ? isEdit
          ? "Edit Jenis Cucian"
          : "Tambah Jenis Cucian"
        : isEdit
          ? "Edit Alat Sewa"
          : "Tambah Alat Sewa";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = {
      kind: modal.kind,
      ...(modal.entry ? { id: modal.entry.id } : {}),
      name: String(form.get("name") ?? "").trim(),
      isActive: form.get("isActive") === "on",
    };
    if (modal.kind === "service") {
      payload.description = String(form.get("description") ?? "").trim();
      payload.pricePerKg = Number(form.get("price"));
      payload.estimatedDays = Number(form.get("days"));
    } else if (modal.kind === "item") {
      payload.price = Number(form.get("price"));
    } else {
      const priceVal = String(form.get("price") ?? "").trim();
      payload.description = String(form.get("description") ?? "").trim();
      payload.price = priceVal ? Number(priceVal) : null;
      payload.priceUnit = String(form.get("priceUnit") ?? "") || null;
      payload.quantityAvailable = Number(form.get("quantity"));
    }
    onSubmit(payload);
  }

  const svc = modal.kind === "service" ? modal.entry : undefined;
  const item = modal.kind === "item" ? modal.entry : undefined;
  const eq = modal.kind === "equipment" ? modal.entry : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-modal-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h2 id="catalog-modal-title" className="text-base font-bold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <label className="block text-sm font-semibold text-slate-800">
            {modal.kind === "equipment" ? "Nama alat" : "Nama layanan"}
            <input
              required
              minLength={2}
              maxLength={120}
              name="name"
              defaultValue={modal.entry?.name ?? ""}
              className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
            />
          </label>

          {modal.kind !== "equipment" && (
            <label className="block text-sm font-semibold text-slate-800">
              {modal.kind === "service" ? "Tarif per kg (Rp)" : "Harga per item (Rp)"}
              <input
                required
                type="number"
                min="0"
                step="100"
                name="price"
                defaultValue={svc?.price_per_kg ?? item?.price ?? ""}
                className="tabular-nums mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
              />
            </label>
          )}

          {modal.kind === "service" && (
            <>
              <label className="block text-sm font-semibold text-slate-800">
                Estimasi pengerjaan (hari)
                <input
                  required
                  type="number"
                  min="1"
                  max="365"
                  name="days"
                  defaultValue={svc?.estimated_days ?? 2}
                  className="tabular-nums mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-800">
                Deskripsi (opsional)
                <input
                  name="description"
                  defaultValue={svc?.description ?? ""}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
                />
              </label>
            </>
          )}

          {modal.kind === "equipment" && (
            <>
              <label className="block text-sm font-semibold text-slate-800">
                Deskripsi / spesifikasi
                <input
                  name="description"
                  defaultValue={eq?.description ?? ""}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-semibold text-slate-800">
                  Harga sewa (opsional)
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    name="price"
                    defaultValue={eq?.price ?? ""}
                    className="tabular-nums mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-sm font-semibold text-slate-800">
                  Satuan harga
                  <select
                    name="priceUnit"
                    defaultValue={eq?.price_unit ?? ""}
                    className="mt-1.5 min-h-10 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-normal"
                  >
                    <option value="">Pilih satuan</option>
                    <option value="hari">Per hari</option>
                    <option value="minggu">Per minggu</option>
                    <option value="bulan">Per bulan</option>
                  </select>
                </label>
              </div>
              <label className="block text-sm font-semibold text-slate-800">
                Jumlah stok tersedia
                <input
                  required
                  type="number"
                  min="0"
                  max="100000"
                  name="quantity"
                  defaultValue={eq?.quantity_available ?? 0}
                  className="tabular-nums mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
                />
              </label>
            </>
          )}

          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={modal.entry?.is_active ?? true}
              className="size-4 accent-brand-600"
            />
            {modal.kind === "equipment" ? "Tampilkan di daftar sewa alat" : "Aktif & tersedia dipesan"}
          </label>

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-10 cursor-pointer rounded-xl bg-brand-500 px-4 text-sm font-bold text-white hover:bg-brand-600"
            >
              {isEdit ? "Terapkan Draft" : "Tambahkan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
