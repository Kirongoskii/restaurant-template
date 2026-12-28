import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";

const ALLOWED_STATUSES = new Set(["new", "cooking", "ready", "served", "cancelled"]);
const ALLOWED_PAYMENTS = new Set(["unpaid", "requested", "paid_mpesa", "paid_cash_card"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (typeof body.status === "string" && ALLOWED_STATUSES.has(body.status)) {
      patch.status = body.status;
    }
    if (typeof body.payment_status === "string" && ALLOWED_PAYMENTS.has(body.payment_status)) {
      patch.payment_status = body.payment_status;
    }
    if (typeof body.mpesa_phone === "string") {
      patch.mpesa_phone = body.mpesa_phone.trim().slice(0, 24) || null;
    }
    if (body.split_count !== undefined) {
      const split = Math.min(20, Math.max(1, Math.floor(Number(body.split_count) || 1)));
      patch.split_count = split;
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("restaurant_table_orders")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ order: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update ticket." },
      { status: 500 }
    );
  }
}
