"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Crown,
  LoaderCircle,
  Mail,
  Phone,
  Save,
  Search,
  Users,
  X,
} from "@/lib/icons";
import { OrderCodeChip } from "@/components/admin/shared/OrderCodeChip";
import { adminRequest } from "@/lib/admin/request";
import { formatMembershipPrice, type MembershipPlan } from "@/lib/membership";

type Member = {
  id: string;
  member_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  package_name: string;
  monthly_price: number;
  discount_percent: number;
  status: string;
  is_active: boolean;
  created_at: string;
};

type MemberStatusFilter = "ALL" | "pending_payment" | "active" | "paused";
type MemberAction = "activate" | "pause" | "resume";

function toWaNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

export function MembershipsPanel({
  token,
  refreshKey = 0,
}: {
  token: string;
  refreshKey?: number;
}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusFilter, setStatusFilter] = useState<MemberStatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [updatingMemberId, setUpdatingMemberId] = useState("");
  const [confirmMember, setConfirmMember] = useState<Member | null>(null);
  const [confirmAction, setConfirmAction] = useState<MemberAction>("activate");
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [memberRes, planRes] = await Promise.all([
        adminRequest<{ members: Member[] }>(token, "/api/admin/members"),
        adminRequest<{ plans: MembershipPlan[] }>(token, "/api/admin/membership-plans"),
      ]);
      setMembers(memberRes.members);
      setPlans(planRes.plans);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Data membership belum dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshKey]);

  async function updateMemberStatus(member: Member, action: MemberAction) {
    const status = action === "pause" ? "paused" : "active";
    setUpdatingMemberId(member.id);
    setError("");
    setNotice("");
    try {
      await adminRequest(token, "/api/admin/members", "PATCH", {
        id: member.id,
        status,
      });
      setMembers((current) =>
        current.map((item) =>
          item.id === member.id ? { ...item, status, is_active: status === "active" } : item,
        ),
      );
      const notice = action === "pause"
        ? "dinonaktifkan sementara"
        : action === "resume"
          ? "diaktifkan kembali"
          : "diaktifkan";
      setNotice(`Membership ${member.full_name} (${member.member_code}) berhasil ${notice}.`);
      setConfirmMember(null);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Status membership gagal diperbarui.",
      );
    } finally {
      setUpdatingMemberId("");
    }
  }

  async function saveSinglePlan(updatedPlan: MembershipPlan) {
    const nextPlans = plans.map((plan) =>
      plan.code === updatedPlan.code ? updatedPlan : plan,
    );
    await adminRequest(token, "/api/admin/membership-plans", "PUT", {
      plans: nextPlans.map(
        ({
          id,
          code,
          name,
          description,
          monthly_price,
          discount_percent,
          priority_queue,
          is_active,
        }) => ({
          id,
          code,
          name,
          description,
          monthly_price,
          discount_percent,
          priority_queue,
          is_active,
        }),
      ),
    });
    setPlans(nextPlans);
    setNotice(`Paket ${updatedPlan.name} berhasil diperbarui.`);
  }

  const counts = useMemo(() => {
    const pending = members.filter((m) => m.status === "pending_payment").length;
    const active = members.filter((m) => m.status === "active").length;
    const paused = members.filter((m) => m.status === "paused").length;
    return { all: members.length, pending, active, paused };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return members.filter((member) => {
      if (statusFilter !== "ALL" && member.status !== statusFilter) return false;
      if (!needle) return true;
      return (
        member.full_name.toLowerCase().includes(needle) ||
        member.member_code.toLowerCase().includes(needle) ||
        member.phone.toLowerCase().includes(needle)
      );
    });
  }, [members, search, statusFilter]);

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {/* 2 Pricing Summary Cards side-by-side */}
      <section aria-label="Ringkasan paket membership">
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl border border-[#E2E8F0] bg-white"
              />
            ))}
          </div>
        ) : plans.length !== 2 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Data paket belum tersedia. Jalankan migrasi paket membership terlebih dahulu.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {plans.map((plan) => (
              <div
                key={plan.code}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`grid size-9 place-items-center rounded-xl ${
                          plan.code === "prioritas"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-brand-50 text-brand-700"
                        }`}
                      >
                        <Crown size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Paket {plan.name}
                        </h2>
                        <p className="text-xs text-slate-500">Kode: {plan.code}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {plan.priority_queue && (
                        <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Antrean Prioritas
                        </span>
                      )}
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          plan.is_active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        {plan.is_active ? "Tampil" : "Disembunyikan"}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {plan.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <div className="flex items-baseline gap-3">
                    <span className="tabular-nums text-xl font-extrabold text-slate-900">
                      {formatMembershipPrice(plan.monthly_price)}
                      <span className="text-xs font-normal text-slate-500">/bulan</span>
                    </span>
                    <span className="tabular-nums rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">
                      Diskon {plan.discount_percent}%
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingPlan(plan)}
                    className="min-h-9 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700"
                  >
                    Edit Paket
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main focus: Daftar Pendaftar Membership */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Daftar Pendaftar Membership</h2>
            <p className="text-xs text-slate-500">
              Verifikasi pembayaran dan kelola member terdaftar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-[#E2E8F0] bg-slate-50 p-1">
              {(
                [
                  { key: "ALL", label: "Semua", count: counts.all },
                  { key: "pending_payment", label: "Menunggu Pembayaran", count: counts.pending },
                  { key: "active", label: "Aktif", count: counts.active },
                  { key: "paused", label: "Nonaktif", count: counts.paused },
                ] as const
              ).map((item) => {
                const active = statusFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatusFilter(item.key)}
                    className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? "bg-brand-50 text-brand-700" : "bg-slate-200/70 text-slate-600"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, kode, WA..."
                aria-label="Cari pendaftar membership"
                className="min-h-9 rounded-xl border border-[#E2E8F0] bg-white pr-3 pl-8 text-xs text-slate-900 outline-none focus:border-brand-500"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-14 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="py-14 text-center">
            <Users size={30} className="mx-auto text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-slate-800">
              Tidak ada pendaftar membership
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pendaftar yang sesuai filter akan tampil di sini.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Member &amp; Kode</th>
                    <th className="px-5 py-3">Kontak</th>
                    <th className="px-5 py-3">Paket &amp; Tarif</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredMembers.map((member) => {
                    const isActive = member.status === "active";
                    const isPaused = member.status === "paused";
                    const action: MemberAction = isActive ? "pause" : isPaused ? "resume" : "activate";
                    const statusLabel = isActive
                      ? "Aktif"
                      : member.status === "pending_payment"
                        ? "Menunggu Pembayaran"
                        : isPaused
                          ? "Nonaktif sementara"
                          : member.status;
                    return (
                      <tr key={member.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 align-top">
                          <p className="font-semibold text-slate-900">{member.full_name}</p>
                          <div className="mt-1">
                            <OrderCodeChip
                              code={member.member_code}
                              truncate={false}
                              labelPrefix="kode member"
                            />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Daftar{" "}
                            {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
                              new Date(member.created_at),
                            )}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 align-top text-xs text-slate-600">
                          <p className="flex items-center gap-1.5 font-medium text-slate-800">
                            <Phone size={13} className="text-slate-400" />
                            {member.phone}
                          </p>
                          {member.email && (
                            <p className="mt-1 flex items-center gap-1.5 text-slate-500">
                              <Mail size={13} className="text-slate-400" />
                              {member.email}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 align-top">
                          <p className="font-medium text-slate-900">Paket {member.package_name}</p>
                          <p className="tabular-nums mt-0.5 text-xs text-slate-500">
                            {formatMembershipPrice(member.monthly_price)}/bln · Diskon{" "}
                            {member.discount_percent}%
                          </p>
                        </td>
                        <td className="px-5 py-3.5 align-top">
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              isActive
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : isPaused
                                  ? "border-slate-200 bg-slate-100 text-slate-700"
                                  : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            <span
                              className={`size-1.5 shrink-0 rounded-full ${
                                isActive ? "bg-emerald-500" : isPaused ? "bg-slate-400" : "bg-amber-500"
                              }`}
                            />
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right align-top">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={updatingMemberId === member.id}
                              onClick={() => {
                                setConfirmAction(action);
                                setConfirmMember(member);
                              }}
                              className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors disabled:opacity-50 ${
                                action === "pause"
                                  ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                  : "bg-brand-500 text-white hover:bg-brand-600"
                              }`}
                            >
                              {updatingMemberId === member.id ? (
                                <LoaderCircle size={13} className="animate-spin" />
                              ) : action === "pause" ? (
                                <X size={14} aria-hidden="true" />
                              ) : (
                                <CheckCircle2 size={14} aria-hidden="true" />
                              )}
                              {action === "pause"
                                ? "Nonaktifkan"
                                : action === "resume"
                                  ? "Aktifkan kembali"
                                  : "Aktifkan / Konfirmasi Bayar"}
                            </button>
                            <a
                              href={`https://wa.me/${toWaNumber(member.phone)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <Phone size={13} aria-hidden="true" />
                              Hubungi WA
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#E2E8F0] md:hidden">
              {filteredMembers.map((member) => {
                const isActive = member.status === "active";
                const isPaused = member.status === "paused";
                const action: MemberAction = isActive ? "pause" : isPaused ? "resume" : "activate";
                return (
                  <div key={member.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{member.full_name}</p>
                        <div className="mt-1">
                          <OrderCodeChip
                            code={member.member_code}
                            truncate={false}
                            labelPrefix="kode member"
                          />
                        </div>
                      </div>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : isPaused
                              ? "border-slate-200 bg-slate-100 text-slate-700"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {isActive
                        ? "Aktif"
                        : member.status === "pending_payment"
                          ? "Menunggu Pembayaran"
                          : isPaused
                            ? "Nonaktif sementara"
                            : member.status}
                      </span>
                    </div>
                    <p className="tabular-nums mt-2 text-xs font-semibold text-slate-700">
                      Paket {member.package_name} · {formatMembershipPrice(member.monthly_price)}
                      /bln (Diskon {member.discount_percent}%)
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{member.phone}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={updatingMemberId === member.id}
                        onClick={() => {
                          setConfirmAction(action);
                          setConfirmMember(member);
                        }}
                        className={`inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold disabled:opacity-50 ${
                          action === "pause"
                            ? "border border-rose-200 bg-rose-50 text-rose-700"
                            : "bg-brand-500 text-white"
                        }`}
                      >
                        {action === "pause" ? <X size={14} /> : <Check size={14} />}
                        {action === "pause"
                          ? "Nonaktifkan"
                          : action === "resume"
                            ? "Aktifkan kembali"
                            : "Aktifkan / Konfirmasi Bayar"}
                      </button>
                      <a
                        href={`https://wa.me/${toWaNumber(member.phone)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800"
                      >
                        <Phone size={13} />
                        Hubungi WA
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Confirm Activate Modal */}
      {confirmMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => !updatingMemberId && setConfirmMember(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-member-title"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-member-title" className="text-base font-bold text-slate-900">
              {confirmAction === "pause"
                ? "Nonaktifkan Membership Sementara"
                : confirmAction === "resume"
                  ? "Aktifkan Kembali Membership"
                  : "Konfirmasi Aktivasi Membership"}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {confirmAction === "pause" ? (
                <>Diskon membership <strong className="text-slate-900">{confirmMember.full_name}</strong> tidak berlaku untuk penetapan harga baru selama status nonaktif. Membership dan riwayatnya tetap tersimpan; Anda dapat mengaktifkannya kembali kapan saja.</>
              ) : confirmAction === "resume" ? (
                <>Aktifkan kembali membership <strong className="text-slate-900">{confirmMember.full_name}</strong>? Diskon kembali berlaku untuk harga yang ditetapkan setelah aktivasi.</>
              ) : (
                <>Pastikan pembayaran untuk <strong className="text-slate-900">{confirmMember.full_name}</strong> (<span className="font-mono text-xs font-semibold text-brand-700">{confirmMember.member_code}</span>) sebesar <strong className="tabular-nums text-slate-900">{formatMembershipPrice(confirmMember.monthly_price)}</strong> sudah diterima.</>
              )}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(updatingMemberId)}
                onClick={() => setConfirmMember(null)}
                className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(updatingMemberId)}
                onClick={() => void updateMemberStatus(confirmMember, confirmAction)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {updatingMemberId === confirmMember.id && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                {confirmAction === "pause"
                  ? "Ya, Nonaktifkan"
                  : confirmAction === "resume"
                    ? "Ya, Aktifkan Kembali"
                    : "Ya, Aktifkan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Plan Modal */}
      {editingPlan && (
        <MembershipPlanModal
          plan={editingPlan}
          onClose={() => setEditingPlan(null)}
          onSave={saveSinglePlan}
        />
      )}
    </div>
  );
}

function MembershipPlanModal({
  plan,
  onClose,
  onSave,
}: {
  plan: MembershipPlan;
  onClose: () => void;
  onSave: (updated: MembershipPlan) => Promise<void>;
}) {
  const [form, setForm] = useState<MembershipPlan>(plan);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(form);
      onClose();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Perubahan paket belum dapat disimpan.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-plan-title"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 id="edit-plan-title" className="text-base font-bold text-slate-900">
              Edit Paket {plan.code === "hemat" ? "Hemat" : "Prioritas"}
            </h2>
            <p className="text-xs text-slate-500">
              Perubahan langsung tampil di halaman pendaftaran Membership.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal edit paket"
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-800">
              Nama paket
              <input
                required
                minLength={2}
                maxLength={60}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
              />
            </label>
            <label className="text-sm font-semibold text-slate-800">
              Harga per bulan (Rp)
              <input
                required
                type="number"
                min={1}
                max={100000000}
                step={1000}
                value={form.monthly_price}
                onChange={(e) => setForm({ ...form, monthly_price: Number(e.target.value) })}
                className="tabular-nums mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
              />
            </label>
            <label className="text-sm font-semibold text-slate-800">
              Diskon (%)
              <input
                required
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.discount_percent}
                onChange={(e) => setForm({ ...form, discount_percent: Number(e.target.value) })}
                className="tabular-nums mt-1.5 min-h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm font-normal"
              />
            </label>
            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={form.priority_queue}
                  onChange={(e) => setForm({ ...form, priority_queue: e.target.checked })}
                  className="size-4 accent-brand-600"
                />
                Antrean prioritas
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="size-4 accent-brand-600"
                />
                Tampilkan ke pelanggan
              </label>
            </div>
          </div>

          <label className="block text-sm font-semibold text-slate-800">
            Deskripsi paket
            <textarea
              required
              minLength={2}
              maxLength={350}
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1.5 w-full resize-y rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-normal"
            />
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
              disabled={saving}
              className="min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />}
              {saving ? "Menyimpan…" : "Simpan Paket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
