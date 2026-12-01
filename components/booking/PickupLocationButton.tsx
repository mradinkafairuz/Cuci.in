"use client";

import { useState } from "react";
import { MapPin, Navigation } from "@/lib/icons";

export type PickupLocation = {
  address: string;
  latitude: number;
  longitude: number;
};

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Browser ini tidak mendukung deteksi lokasi."));
      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, (error) => {
      if (error.code === error.PERMISSION_DENIED) {
        reject(new Error("Izin lokasi belum diberikan. Aktifkan izin lokasi untuk mengisi alamat otomatis."));
      } else if (error.code === error.TIMEOUT) {
        reject(new Error("Lokasi belum ditemukan. Pastikan GPS aktif lalu coba lagi."));
      } else {
        reject(new Error("Lokasi belum dapat ditemukan. Pastikan GPS aktif lalu coba lagi."));
      }
    }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 });
  });
}

export function PickupLocationButton({ onLocationResolved }: { onLocationResolved: (location: PickupLocation) => void }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function fillFromLocation() {
    if (loading) return;
    setLoading(true);
    setMessage("");
    setError(false);

    try {
      const position = await getCurrentPosition();
      const { latitude, longitude } = position.coords;
      const params = new URLSearchParams({ lat: latitude.toString(), lon: longitude.toString() });
      const response = await fetch(`/api/location/reverse?${params}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12_000),
      });
      const result: { address?: string; error?: string } = await response.json();
      if (!response.ok || !result.address) {
        throw new Error(result.error ?? "Alamat otomatis belum dapat diambil. Coba lagi atau tulis alamat secara manual.");
      }

      onLocationResolved({ address: result.address, latitude, longitude });
      setMessage("Alamat berhasil diisi dari lokasi Anda. Periksa kembali sebelum membuat pesanan.");
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : "Alamat dari lokasi belum dapat dimuat. Silakan isi manual.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sm:col-span-2">
      <button
        type="button"
        onClick={() => void fillFromLocation()}
        disabled={loading}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand-300 bg-white px-3.5 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-wait disabled:opacity-60"
      >
        {loading ? <Navigation size={16} className="animate-pulse" aria-hidden="true" /> : <MapPin size={16} aria-hidden="true" />}
        {loading ? "Mencari lokasi..." : "Isi alamat dari lokasi saya"}
      </button>
      {message && <p role={error ? "alert" : "status"} className={`mt-2 text-xs ${error ? "text-red-700" : "text-muted"}`}>{message}</p>}
    </div>
  );
}
