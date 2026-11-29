import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = ["pending_payment", "active", "paused", "expired", "cancelled"] as const;
type MemberStatus = (typeof ALLOWED_STATUSES)[number];

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (!access.ok) return access.response;

  try {
    const { data, error } = await access.supabase
      .from("memberships")
      .select("id, member_code, full_name, phone, email, package_code, package_name, monthly_price, discount_percent, status, is_active, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return NextResponse.json({ members: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to load Cuci.in memberships:", error);
    return NextResponse.json({ error: "Daftar member belum dapat dimuat." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const access = await requireAdmin(request);
  if (!access.ok) return access.response;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (!isUuid(body.id) || typeof body.status !== "string" || !ALLOWED_STATUSES.includes(body.status as MemberStatus)) {
    return NextResponse.json({ error: "Data status member tidak valid." }, { status: 400 });
  }

  const nextStatus = body.status as MemberStatus;
  const nextActive = nextStatus === "active";

  try {
    const { data, error } = await access.supabase
      .from("memberships")
      .update({ status: nextStatus, is_active: nextActive })
      .eq("id", body.id)
      .select("id, status, is_active")
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Data member tidak ditemukan." }, { status: 404 });

    return NextResponse.json({ member: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to update Cuci.in membership:", error);
    return NextResponse.json({ error: "Status membership belum dapat diperbarui." }, { status: 503 });
  }
}
