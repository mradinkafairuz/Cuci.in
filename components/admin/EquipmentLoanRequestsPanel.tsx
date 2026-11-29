"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, PackageOpen, Phone } from "@/lib/icons";
import { adminRequest } from "@/lib/admin/request";

type LoanStatus = "MENUNGGU" | "DISETUJUI" | "DIKEMBALIKAN" | "DITOLAK";
type LoanRequest = {
  id: string;
  borrower_name: string;
  phone: string;
  equipment_name: string;
  quantity: number;
  start_date: string;
  return_date: string;
  notes: string | null;
  status: LoanStatus;
  created_at: string;
};

const statusNames: Record<LoanStatus, string> = {
  MENUNGGU: "Menunggu konfirmasi",
  DISETUJUI: "Disetujui",
  DIKEMBALIKAN: "Dikembalikan",
  DITOLAK: "Ditolak",
};

const statuses = Object.keys(statusNames) as LoanStatus[];

export function EquipmentLoanRequestsPanel({
  token,
  refreshKey = 0,
}: {
  token: string;
  refreshKey?: number;
}) {
  const [requests, setRequests] = useState<LoanRequest[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminRequest<{
        requests: LoanRequest[];
        page: number;
        hasMore: boolean;
      }>(token, `/api/admin/equipment-loans?page=${page}`);
      setRequests(result.requests);
      setHasMore(result.hasMore);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Permintaan sewa alat belum dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, token]);

  useEffect(() => {
    void refresh();
  }, [refresh, refreshKey]);

  async function changeStatus(id: string, status: LoanStatus) {
    setBusyId(id);
    setError("");
    try {
      await adminRequest(token, "/api/admin/equipment-loans", "PATCH", { id, status });
      await refresh();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Status sewa alat belum dapat diperbarui.",
      );
    } finally {
      setBusyId("");
    }
  }

  if (loading) {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
        ))}
      </div>
    );
  }

  if (error && requests.length === 0) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="mt-3 min-h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-slate-700"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 text-center">
        <PackageOpen size={30} className="mx-auto text-slate-300" aria-hidden="true" />
        <p className="mt-3 text-sm font-bold text-slate-800">Belum ada pengajuan sewa alat</p>
        <p className="mt-1 text-xs text-slate-500">Pengajuan penyewaan baru akan muncul di sini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {requests.map((request) => {
          const phone = request.phone.replace(/\D/g, "").replace(/^0/, "62");
          return (
            <div
              key={request.id}
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">
                      {request.equipment_name}{" "}
                      <span className="tabular-nums text-slate-500">× {request.quantity}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {request.borrower_name} · {request.phone}
                    </p>
                  </div>
                  <select
                    aria-label={`Status sewa ${request.equipment_name}`}
                    value={request.status}
                    disabled={busyId === request.id}
                    onChange={(event) =>
                      void changeStatus(request.id, event.target.value as LoanStatus)
                    }
                    className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {statusNames[status]}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                  <CalendarDays size={14} aria-hidden="true" />
                  {new Date(`${request.start_date}T00:00:00`).toLocaleDateString("id-ID")} –{" "}
                  {new Date(`${request.return_date}T00:00:00`).toLocaleDateString("id-ID")}
                </p>
                {request.notes && <p className="mt-2 text-xs text-slate-600">{request.notes}</p>}
              </div>

              <div className="mt-3 border-t border-slate-100 pt-3">
                <a
                  href={`https://wa.me/${phone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Phone size={13} aria-hidden="true" />
                  Hubungi peminjam
                </a>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
        <span className="tabular-nums">
          Halaman {page} · {requests.length} permintaan
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
            className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold text-slate-700 disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={!hasMore}
            onClick={() => setPage((value) => value + 1)}
            className="min-h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold text-slate-700 disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
}
