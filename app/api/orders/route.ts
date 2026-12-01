import { NextResponse } from "next/server";
import { requireStaffOrAdmin } from "@/lib/supabase/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getOptionalCustomerSession } from "@/lib/auth/customer-session";
import { getActiveMembershipDiscount } from "@/lib/membership-server";
import { calculateMembershipDiscount } from "@/lib/membership";
import { isValidIndonesianPhone } from "@/lib/utils/phone";
import { generateOrderCode } from "@/lib/utils/generate-order-code";
import { parsePickupAt } from "@/lib/utils/pickup-schedule";
import type { OrderTracking } from "@/types";
import type { Database } from "@/types/database.types";

export const runtime = "nodejs";

type ContactDetails = {
  customerName: string;
  phone: string;
  pickupAddress: string;
  pickupAt: string;
  pickupLatitude: number | null;
  pickupLongitude: number | null;
};

type CreateOrderInput = ContactDetails & (
  | { orderType: "KILOAN"; serviceId: string }
  | { orderType: "SATUAN"; itemId: string; quantity: number }
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseCoordinate(value: unknown, min: number, max: number): number | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

function parseInput(value: unknown): CreateOrderInput | null {
  if (!isRecord(value)) return null;
  const { orderType, customerName, phone, pickupAddress } = value;
  const pickupAt = parsePickupAt(value.pickupAt);
  const pickupLatitude = parseCoordinate(value.pickupLatitude, -90, 90);
  const pickupLongitude = parseCoordinate(value.pickupLongitude, -180, 180);
  if (
    (orderType !== "KILOAN" && orderType !== "SATUAN")
    || typeof customerName !== "string"
    || customerName.trim().length < 2
    || customerName.trim().length > 120
    || typeof phone !== "string"
    || !isValidIndonesianPhone(phone)
    || typeof pickupAddress !== "string"
    || pickupAddress.trim().length < 8
    || pickupAddress.trim().length > 1000
    || pickupLatitude === undefined
    || pickupLongitude === undefined
    || (pickupLatitude === null) !== (pickupLongitude === null)
    || !pickupAt
  ) {
    return null;
  }

  const contactDetails = {
    customerName: customerName.trim(),
    phone: phone.trim(),
    pickupAddress: pickupAddress.trim(),
    pickupAt,
    pickupLatitude,
    pickupLongitude,
  };

  if (
    orderType === "KILOAN"
    && typeof value.serviceId === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.serviceId)
  ) {
    return {
      orderType,
      ...contactDetails,
      serviceId: value.serviceId,
    };
  }

  if (
    orderType === "SATUAN"
    && typeof value.itemId === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.itemId)
    && typeof value.quantity === "number"
    && Number.isInteger(value.quantity)
    && value.quantity >= 1
    && value.quantity <= 99
  ) {
    return {
      orderType,
      ...contactDetails,
      itemId: value.itemId,
      quantity: value.quantity,
    };
  }

  return null;
}

function formatEstimatedDone(date: string | null): string {
  return date
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(date))
    : "Menunggu konfirmasi";
}

function isMissingPriceQuoteSchema(error: { code?: string; message?: string }) {
  return error.code === "42703"
    || error.code === "PGRST204"
    || Boolean(error.message && /order_type|price_quote_status/i.test(error.message));
}

export async function GET(request: Request) {
  const access = await requireStaffOrAdmin(request);
  if (!access.ok) return access.response;

  try {
    const { data, error } = await access.supabase
      .from("orders")
      .select("id, order_code, order_type, process_status, payment_status, price_quote_status, weight_kg, total_price, membership_discount_percent, membership_discount_amount, pickup_at, pickup_address, pickup_latitude, pickup_longitude, created_at, customer_name, contact_phone, service_id, services(name, price_per_kg), order_items(item_name, unit_price, quantity)")
      .in("price_quote_status", ["MENUNGGU_TIMBANG", "MENUNGGU_PERSETUJUAN"])
      .is("archived_at", null)
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) throw error;

    const orders = data.map((row) => {
      const service = Array.isArray(row.services) ? row.services[0] : row.services;
      return {
        id: row.id,
        code: row.order_code,
        orderType: row.order_type,
        quoteStatus: row.price_quote_status,
        processStatus: row.process_status,
        paymentStatus: row.payment_status,
        customerName: row.customer_name ?? "Pelanggan",
        phone: row.contact_phone,
        pickupAt: row.pickup_at,
        pickupAddress: row.pickup_address,
        pickupLatitude: row.pickup_latitude,
        pickupLongitude: row.pickup_longitude,
        serviceId: row.service_id,
        serviceName: service?.name ?? (row.order_type === "SATUAN" ? "Cuci Satuan" : "Layanan laundry"),
        pricePerKg: service ? Number(service.price_per_kg) : null,
        weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
        total: row.total_price === null ? null : Number(row.total_price),
        discountPercent: row.membership_discount_percent,
        discountAmount: row.membership_discount_amount,
        createdAt: row.created_at,
        items: row.order_items.map((item) => ({
          name: item.item_name,
          processingMethod: "Pencucian sesuai jenis kain",
          unitPrice: Number(item.unit_price),
          quantity: item.quantity,
        })),
      };
    });

    return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to load Supabase order quote queue:", error);
    return NextResponse.json({ error: "Antrean pesanan belum dapat dimuat." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 10_000) {
    return NextResponse.json({ error: "Data pesanan terlalu besar." }, { status: 413 });
  }

  let input: CreateOrderInput | null;
  try {
    input = parseInput(await request.json());
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (!input) {
    return NextResponse.json({ error: "Periksa kembali data pesanan Anda." }, { status: 400 });
  }

  try {
    const supabase = createSupabaseAdminClient();
    const customerSession = await getOptionalCustomerSession(request, supabase);
    if (!customerSession.ok) {
      return NextResponse.json({ error: customerSession.error }, { status: customerSession.status });
    }
    const membershipDiscountPercent = input.orderType === "SATUAN"
      ? await getActiveMembershipDiscount(supabase, customerSession.customerId)
      : 0;

    const { data: settings, error: settingsError } = await supabase
      .from("business_settings")
      .select("is_accepting_orders")
      .eq("id", 1)
      .single();
    if (settingsError) throw settingsError;
    if (!settings.is_accepting_orders) {
      return NextResponse.json(
        { error: "Penerimaan pesanan sedang dijeda. Silakan hubungi laundry untuk informasi lebih lanjut." },
        { status: 409 },
      );
    }

    let serviceId: string | null = null;
    let serviceName = "Cuci Satuan";
    let estimatedDoneAt: string | null = null;
    let totalPrice: number | null = null;
    let orderDiscountAmount = 0;
    let servicePricePerKg: number | null = null;
    let capacityApprovalStatus: "NOT_REQUIRED" | "PENDING" = "NOT_REQUIRED";
    const priceQuoteStatus: NonNullable<Database["public"]["Tables"]["orders"]["Insert"]["price_quote_status"]> =
      input.orderType === "KILOAN" ? "MENUNGGU_TIMBANG" : "DISETUJUI";
    let orderItem: { itemId: string; itemName: string; unitPrice: number; quantity: number } | null = null;

    if (input.orderType === "KILOAN") {
      const { data: service, error } = await supabase
        .from("services")
        .select("id, name, price_per_kg, estimated_days")
        .eq("id", input.serviceId)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      if (!service) {
        return NextResponse.json({ error: "Layanan tidak tersedia. Muat ulang halaman dan coba lagi." }, { status: 400 });
      }

      serviceId = service.id;
      serviceName = service.name;
      servicePricePerKg = Number(service.price_per_kg);
      capacityApprovalStatus = "PENDING";

      const estimate = new Date();
      estimate.setDate(estimate.getDate() + service.estimated_days);
      estimatedDoneAt = estimate.toISOString();
    } else {
      const { data: item, error } = await supabase
        .from("laundry_items")
        .select("id, name, price")
        .eq("id", input.itemId)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      if (!item) {
        return NextResponse.json({ error: "Jenis cucian tidak tersedia. Muat ulang halaman dan coba lagi." }, { status: 400 });
      }

      const quantity = input.quantity;
      const unitPrice = Number(item.price);
      const subtotal = unitPrice * quantity;
      const discount = calculateMembershipDiscount(subtotal, membershipDiscountPercent);
      totalPrice = discount.total;
      orderDiscountAmount = discount.discountAmount;
      serviceName = `${item.name} (${quantity} item)`;
      orderItem = { itemId: item.id, itemName: item.name, unitPrice, quantity };
    }

    let createdOrder: { id: string; order_code: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const orderCode = generateOrderCode();
      const orderValues: Database["public"]["Tables"]["orders"]["Insert"] = {
        order_code: orderCode,
        customer_id: customerSession.customerId,
        customer_name: input.customerName,
        contact_phone: input.phone,
        pickup_address: input.pickupAddress,
        pickup_at: input.pickupAt,
        pickup_latitude: input.pickupLatitude,
        pickup_longitude: input.pickupLongitude,
        service_id: serviceId,
        order_type: input.orderType,
        membership_discount_percent: membershipDiscountPercent,
        membership_discount_amount: orderDiscountAmount,
        price_quote_status: priceQuoteStatus,
        process_status: input.orderType === "KILOAN" ? "MENUNGGU" : "DITERIMA",
        payment_status: "UNPAID" as const,
        weight_kg: null,
        total_price: totalPrice,
        estimated_done_at: estimatedDoneAt,
      };
      let result = await supabase
        .from("orders")
        .insert(orderValues)
        .select("id, order_code")
        .single();

      if (result.error && isMissingPriceQuoteSchema(result.error)) {
        const legacyValues: Database["public"]["Tables"]["orders"]["Insert"] = {
          order_code: orderCode,
          customer_id: customerSession.customerId,
          customer_name: input.customerName,
          contact_phone: input.phone,
          pickup_address: input.pickupAddress,
          pickup_at: input.pickupAt,
          pickup_latitude: input.pickupLatitude,
          pickup_longitude: input.pickupLongitude,
          service_id: serviceId,
          order_type: input.orderType,
          membership_discount_percent: membershipDiscountPercent,
          membership_discount_amount: orderDiscountAmount,
          service_price_per_kg: servicePricePerKg,
          capacity_approval_status: capacityApprovalStatus,
          process_status: input.orderType === "KILOAN" ? "MENUNGGU" : "DITERIMA",
          payment_status: "UNPAID",
          weight_kg: null,
          total_price: totalPrice,
          estimated_done_at: estimatedDoneAt,
        };
        result = await supabase
          .from("orders")
          .insert(legacyValues)
          .select("id, order_code")
          .single();
      }

      const { data, error } = result;

      if (!error) {
        createdOrder = data;
        break;
      }
      if (error.code !== "23505" || attempt === 2) throw error;
    }

    if (!createdOrder) throw new Error("Could not reserve a unique order code.");

    if (orderItem) {
      const { error } = await supabase.from("order_items").insert({
        order_id: createdOrder.id,
        item_id: orderItem.itemId,
        item_name: orderItem.itemName,
        unit_price: orderItem.unitPrice,
        quantity: orderItem.quantity,
      });

      if (error) {
        const { error: cleanupError } = await supabase.from("orders").delete().eq("id", createdOrder.id);
        if (cleanupError) {
          console.error("Failed to remove incomplete laundry order:", cleanupError);
        }
        throw error;
      }
    }

    const order: OrderTracking = {
      code: createdOrder.order_code,
      customerName: input.customerName,
      phone: input.phone,
      pickupAddress: input.pickupAddress,
      pickupAt: input.pickupAt,
      serviceName,
      status: input.orderType === "KILOAN" ? "menunggu" : "diterima",
      paymentStatus: "belum_bayar",
      weightKg: null,
      total: totalPrice,
      discountPercent: membershipDiscountPercent,
      discountAmount: orderDiscountAmount,
      estimatedDone: formatEstimatedDone(estimatedDoneAt),
      capacityApprovalStatus: capacityApprovalStatus === "PENDING" ? "pending" : "not_required",
    };

    return NextResponse.json({ order }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to create Supabase laundry order:", error);
    return NextResponse.json(
      { error: "Pesanan belum dapat disimpan. Silakan coba lagi." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
