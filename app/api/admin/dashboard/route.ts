import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";
import { getJakartaDayBounds } from "@/lib/utils/jakarta-day";
import type { Tables } from "@/types/database.types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PeriodKey = "today" | "7d" | "month" | "all";

type DashboardOrder = Pick<
  Tables<"orders">,
  | "id"
  | "order_code"
  | "customer_name"
  | "customer_message"
  | "contact_phone"
  | "pickup_address"
  | "pickup_latitude"
  | "pickup_longitude"
  | "order_type"
  | "service_id"
  | "service_price_per_kg"
  | "weight_kg"
  | "total_price"
  | "process_status"
  | "payment_status"
  | "price_quote_status"
  | "capacity_approval_status"
  | "created_at"
  | "pickup_at"
  | "archived_at"
  | "notes"
>;

const DAY_MS = 24 * 60 * 60 * 1000;

function parsePeriod(raw: string | null): PeriodKey {
  if (raw === "today" || raw === "7d" || raw === "month" || raw === "all") return raw;
  return "all";
}

function getJakartaTodayYmd(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function getJakartaPeriodRange(period: PeriodKey, now = new Date()) {
  if (period === "all") return null;

  const todayYmd = getJakartaTodayYmd(now);
  const todayStartMs = Date.parse(`${todayYmd}T00:00:00+07:00`);
  const todayEndMs = todayStartMs + DAY_MS;

  if (period === "today") {
    return {
      startIso: new Date(todayStartMs).toISOString(),
      endIso: new Date(todayEndMs).toISOString(),
      startMs: todayStartMs,
      endMs: todayEndMs,
    };
  }

  if (period === "7d") {
    // 7 calendar days inclusive of today in Asia/Jakarta (e.g. 23 Nov 00:00 WIB .. 29 Nov 23:59:59 WIB)
    const startMs = todayStartMs - 6 * DAY_MS;
    return {
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(todayEndMs).toISOString(),
      startMs,
      endMs: todayEndMs,
    };
  }

  const monthStartMs = Date.parse(`${todayYmd.slice(0, 7)}-01T00:00:00+07:00`);
  return {
    startIso: new Date(monthStartMs).toISOString(),
    endIso: new Date(todayEndMs).toISOString(),
    startMs: monthStartMs,
    endMs: todayEndMs,
  };
}

function isIsoInRange(iso: string | null | undefined, startMs: number, endMs: number): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && ts >= startMs && ts < endMs;
}

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (!access.ok) return access.response;

  try {
    const supabase = access.supabase;
    const period = parsePeriod(new URL(request.url).searchParams.get("period"));
    const periodRange = getJakartaPeriodRange(period);
    const { start, end } = getJakartaDayBounds();

    let periodOrdersQuery = supabase
      .from("orders")
      .select("total_price, payment_status, process_status, created_at, updated_at, paid_at, archived_at")
      .is("archived_at", null);

    if (periodRange) {
      // Include orders created, updated (e.g. completed), or paid within the Jakarta period
      periodOrdersQuery = periodOrdersQuery.or(
        `created_at.gte.${periodRange.startIso},updated_at.gte.${periodRange.startIso},paid_at.gte.${periodRange.startIso}`,
      );
    }

    const unpaidReceivablesQuery = supabase
      .from("orders")
      .select("total_price")
      .is("archived_at", null)
      .eq("payment_status", "UNPAID")
      .neq("process_status", "DIBATALKAN");

    const [
      servicesResult,
      itemsResult,
      equipmentResult,
      settingsResult,
      customersResult,
      metricsResult,
      recentOrdersResult,
      periodOrdersResult,
      unpaidReceivablesResult,
    ] = await Promise.all([
      supabase
        .from("services")
        .select("id, slug, name, description, price_per_kg, estimated_days, is_active, created_at")
        .order("name"),
      supabase
        .from("laundry_items")
        .select("id, slug, name, price, is_active, created_at")
        .order("name"),
      supabase
        .from("b2b_equipment")
        .select("id, name, description, price, price_unit, quantity_available, is_active, created_at")
        .order("name"),
      supabase
        .from("business_settings")
        .select("daily_capacity_kg, is_accepting_orders, business_hours")
        .eq("id", 1)
        .single(),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "pelanggan"),
      supabase.rpc("admin_dashboard_metrics", { p_start: start, p_end: end }).single(),
      supabase
        .from("orders")
        .select("id, order_code, customer_name, customer_message, contact_phone, pickup_address, pickup_latitude, pickup_longitude, order_type, service_id, service_price_per_kg, weight_kg, total_price, process_status, payment_status, price_quote_status, capacity_approval_status, created_at, pickup_at, archived_at, notes")
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(5),
      periodOrdersQuery,
      unpaidReceivablesQuery,
    ]);

    for (const result of [
      servicesResult,
      itemsResult,
      equipmentResult,
      settingsResult,
      customersResult,
      metricsResult,
      recentOrdersResult,
      periodOrdersResult,
      unpaidReceivablesResult,
    ]) {
      if (result.error) throw result.error;
    }
    if (!servicesResult.data || !itemsResult.data || !equipmentResult.data || !settingsResult.data || !metricsResult.data) {
      throw new Error("Admin dashboard query returned no data.");
    }

    const serviceNames = new Map(servicesResult.data.map((service) => [service.id, service.name]));
    const recentOrders = (recentOrdersResult.data as DashboardOrder[]).map((order) => ({
      ...order,
      service_name: order.service_id ? serviceNames.get(order.service_id) ?? "Layanan nonaktif" : "Cuci Satuan",
    }));

    let paidRevenue = 0;
    let totalOrders = 0;
    let activeOrdersCount = 0;
    let completedOrdersCount = 0;

    for (const row of periodOrdersResult.data ?? []) {
      const total = Number(row.total_price ?? 0);

      if (!periodRange) {
        totalOrders += 1;
        if (row.payment_status === "PAID") paidRevenue += total;
        if (row.process_status === "SELESAI") completedOrdersCount += 1;
        else if (row.process_status !== "DIBATALKAN") activeOrdersCount += 1;
        continue;
      }

      const { startMs, endMs } = periodRange;
      const createdInPeriod = isIsoInRange(row.created_at, startMs, endMs);
      const updatedInPeriod = isIsoInRange(row.updated_at, startMs, endMs);
      const paidInPeriod =
        row.payment_status === "PAID" &&
        isIsoInRange(row.paid_at ?? row.updated_at ?? row.created_at, startMs, endMs);
      const completedInPeriod =
        row.process_status === "SELESAI" &&
        isIsoInRange(row.updated_at ?? row.created_at, startMs, endMs);

      if (paidInPeriod) {
        paidRevenue += total;
      }
      if (completedInPeriod) {
        completedOrdersCount += 1;
      } else if (
        row.process_status !== "SELESAI" &&
        row.process_status !== "DIBATALKAN" &&
        (createdInPeriod || updatedInPeriod)
      ) {
        activeOrdersCount += 1;
      }

      if (createdInPeriod || updatedInPeriod || paidInPeriod) {
        totalOrders += 1;
      }
    }

    let unpaidRevenue = 0;
    const unpaidRows = unpaidReceivablesResult.data ?? [];
    for (const row of unpaidRows) {
      unpaidRevenue += Number(row.total_price ?? 0);
    }

    return NextResponse.json(
      {
        period,
        recentOrders,
        services: servicesResult.data,
        items: itemsResult.data,
        equipment: equipmentResult.data,
        settings: settingsResult.data,
        stats: {
          revenue: paidRevenue,
          unpaidRevenue,
          unpaidCount: unpaidRows.length,
          totalOrders,
          activeOrdersCount,
          completedOrdersCount,
          customers: customersResult.count ?? 0,
          activeServices: servicesResult.data.filter((service) => service.is_active).length,
          usedTodayKg: Number(metricsResult.data.used_today_kg),
          pendingApprovalCount: Number(metricsResult.data.pending_approval_count),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Failed to load admin dashboard:", error);
    return NextResponse.json({ error: "Data admin belum dapat dimuat. Silakan coba lagi." }, { status: 503 });
  }
}
