import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseCoordinate(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function formatPhotonAddress(properties: Record<string, unknown>): string {
  const street = [properties.street, properties.housenumber].filter((part): part is string => typeof part === "string" && Boolean(part.trim())).join(" ");
  return [
    street || properties.name,
    properties.suburb || properties.district,
    properties.city || properties.county,
    properties.state,
    properties.postcode,
    properties.country,
  ].filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .filter((part, index, parts) => parts.indexOf(part) === index)
    .join(", ");
}

function formatNominatimAddress(address: Record<string, unknown>): string {
  const street = [address.road || address.pedestrian || address.footway, address.house_number]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .join(" ");
  return [
    street || address.building || address.amenity,
    address.suburb || address.neighbourhood || address.quarter,
    address.city || address.town || address.village || address.municipality,
    address.state,
    address.postcode,
    address.country,
  ].filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .filter((part, index, parts) => parts.indexOf(part) === index)
    .join(", ");
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const latitude = parseCoordinate(url.searchParams.get("lat"), -90, 90);
  const longitude = parseCoordinate(url.searchParams.get("lon"), -180, 180);
  if (latitude === null || longitude === null) {
    return NextResponse.json({ error: "Koordinat lokasi tidak valid." }, { status: 400 });
  }

  const photonParams = new URLSearchParams({ lat: String(latitude), lon: String(longitude), lang: "id" });
  try {
    const response = await fetch(`https://photon.komoot.io/reverse?${photonParams}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (response.ok) {
      const data: { features?: Array<{ properties?: Record<string, unknown> }> } = await response.json();
      const address = data.features?.[0]?.properties ? formatPhotonAddress(data.features[0].properties) : "";
      if (address) return NextResponse.json({ address }, { headers: { "Cache-Control": "no-store" } });
    }
  } catch (error) {
    console.warn("Photon reverse geocoding failed; trying the backup provider:", error);
  }

  const nominatimParams = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitude),
    lon: String(longitude),
    "accept-language": "id",
    addressdetails: "1",
    zoom: "18",
  });
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${nominatimParams}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Cuci.in/1.0 (pickup address autofill)",
      },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (response.ok) {
      const data: { address?: Record<string, unknown>; display_name?: string } = await response.json();
      const address = data.address ? formatNominatimAddress(data.address) : "";
      const fallbackAddress = address || data.display_name || "";
      if (fallbackAddress) return NextResponse.json({ address: fallbackAddress }, { headers: { "Cache-Control": "no-store" } });
    }
  } catch (error) {
    console.error("Both reverse geocoding providers failed:", error);
  }

  return NextResponse.json(
    { error: "Alamat otomatis belum dapat diambil. Coba lagi atau tulis alamat secara manual." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
