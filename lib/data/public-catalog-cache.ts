import "server-only";

import { revalidateTag } from "next/cache";

export const PUBLIC_CATALOG_CACHE_TAG = "public-catalog";

export function invalidatePublicCatalogCache() {
  revalidateTag(PUBLIC_CATALOG_CACHE_TAG);
}
