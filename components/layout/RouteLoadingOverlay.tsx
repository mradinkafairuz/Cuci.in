"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export function RouteLoadingOverlay() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const showTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      setLoading(false);
      if (showTimeout.current) clearTimeout(showTimeout.current);
      if (hideTimeout.current) clearTimeout(hideTimeout.current);
    }
  }, [pathname]);

  useEffect(() => {
    function clearTimers() {
      if (showTimeout.current) clearTimeout(showTimeout.current);
      if (hideTimeout.current) clearTimeout(hideTimeout.current);
    }

    function handleNavigation(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (destination.pathname === window.location.pathname) return;

      clearTimers();
      showTimeout.current = setTimeout(() => setLoading(true), 120);
      hideTimeout.current = setTimeout(() => setLoading(false), 1800);
    }

    document.addEventListener("click", handleNavigation, true);
    return () => {
      document.removeEventListener("click", handleNavigation, true);
      clearTimers();
    };
  }, []);

  if (!loading) return null;

  return (
    <div role="status" aria-live="polite" aria-label="Memuat halaman" className="fixed inset-0 z-[100] flex items-center justify-center bg-page/95 backdrop-blur-md animate-[routeFadeIn_180ms_ease-out]">
      <div className="flex flex-col items-center">
        <span className="relative flex h-20 w-20 items-center justify-center">
          <span aria-hidden="true" className="absolute inset-1 rounded-full border border-brand-500/35 animate-ping [animation-duration:1.8s]" />
          <span aria-hidden="true" className="absolute inset-1 rounded-full border border-brand-500/25 animate-ping [animation-duration:1.8s] [animation-delay:900ms]" />
          <Image
            src="/images/icon.png"
            alt=""
            width={56}
            height={56}
            sizes="56px"
            className="relative object-contain"
          />
        </span>
        <span className="mt-4 text-lg font-bold tracking-tight text-ink">Cuci.in</span>
        <span className="mt-1 text-sm text-muted">Sebentar, ya…</span>
      </div>
    </div>
  );
}
