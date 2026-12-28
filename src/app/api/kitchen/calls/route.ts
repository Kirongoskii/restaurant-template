import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";

const ALLOWED_TYPES = new Set(["waiter", "water", "bill", "mpesa_pay"]);

export async function GET(request: NextRequest) {
  const tableParam = request.nextUrl.searchParams.get("table");
  const supabase = getSupabaseServerClient();

  let query = supabase
    .from("restaurant_service_calls")
    .select("*")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(40);

  if (tableParam) {
    const tableNum = Number(tableParam);
    if (Number.isInteger(tableNum) && tableNum >= 1 && tableNum <= 99) {
      query = query.eq("table_number", tableNum);
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ calls: data ?? [] });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tableNumber = Number(body.tableNumber);
    const callType = String(body.callType || "");

    if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > 99) {
      return NextResponse.json({ error: "Invalid table number" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(callType)) {
      return NextResponse.json({ error: "Invalid service request type" }, { status: 400 });
    }

    const note = String(body.note || "").trim().slice(0, 200) || null;
    const supabase = getSupabaseServerClient();

    const { data, error } = await supabase
      .from("restaurant_service_calls")
      .insert({
        table_number: tableNumber,
        call_type: callType,
        note,
        status: "open",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ call: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not send table alert." },
      { status: 500 }
    );
  }
}
