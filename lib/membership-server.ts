import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export async function getActiveMembershipDiscount(
  supabase: SupabaseClient<Database>,
  customerId: string | null,
): Promise<number> {
  if (!customerId) return 0;

  const { data, error } = await supabase
    .from("memberships")
    .select("discount_percent")
    .eq("customer_id", customerId)
    .eq("status", "active")
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;

  return data?.discount_percent ?? 0;
}
