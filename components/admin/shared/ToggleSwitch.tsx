"use client";

export function ToggleSwitch({
  checked,
  onChange,
  label,
  size = "md",
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  size?: "md" | "lg";
  disabled?: boolean;
}) {
  const trackSize = size === "lg" ? "h-7 w-12" : "h-6 w-11";
  const thumbSize = size === "lg" ? "size-6" : "size-5";
  const translate = size === "lg" ? "translate-x-5" : "translate-x-5";

  return (
    <label className={`inline-flex items-center gap-2.5 ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
      <button
        role="switch"
        type="button"
        disabled={disabled}
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ${trackSize} ${checked ? "bg-brand-500" : "bg-slate-200"} ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
      >
        <span
          className={`inline-block rounded-full bg-white shadow-xs transition-transform duration-150 ${thumbSize} ${checked ? translate : "translate-x-0.5"}`}
        />
      </button>
      {label && <span className="text-sm font-medium text-slate-700">{label}</span>}
    </label>
  );
}
