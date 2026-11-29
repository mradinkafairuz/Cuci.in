"use client";

import { useState } from "react";
import { Check } from "@/lib/icons";

export function truncateOrderCode(code: string): string {
  if (code.length <= 14) return code;
  return `${code.slice(0, 8)}...${code.slice(-4)}`;
}

export function OrderCodeChip({
  code,
  truncate = true,
  labelPrefix = "kode",
}: {
  code: string;
  truncate?: boolean;
  labelPrefix?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Salin ${labelPrefix}: ${code}`}
      aria-label={`Salin ${labelPrefix} ${code}`}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 transition-colors duration-150 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
    >
      {copied ? (
        <>
          <Check size={12} className="shrink-0 text-emerald-600" aria-hidden="true" />
          <span className="text-emerald-700">Disalin</span>
        </>
      ) : (
        <span>{truncate ? truncateOrderCode(code) : code}</span>
      )}
    </button>
  );
}
