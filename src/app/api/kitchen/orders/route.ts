import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";
import { MENU_ITEMS } from "@/data/menu";
import { makeTicketCode, type TableOrderItem } from "@/lib/kitchen";

export async function GET(request: NextRequest) {
  const tableParam = request.nextUrl.searchParams.get("table");
  const includeServed = request.nextUrl.searchParams.get("includeServed") === "1";

  const supabase = getSupabaseServerClient();
  let query = supabase
    .from("restaurant_table_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(60);

  if (tableParam) {
    const tableNum = Number(tableParam);
    if (!Number.isInteger(tableNum) || tableNum < 1 || tableNum > 99) {
      return NextResponse.json({ error: "Invalid table number" }, { status: 400 });
    }
    query = query.eq("table_number", tableNum);
  } else if (!includeServed) {
    query = query.in("status", ["new", "cooking", "ready"]);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ orders: data ?? [] });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tableNumber = Number(body.tableNumber);
    if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > 99) {
      return NextResponse.json({ error: "Choose a valid table number (1–99)." }, { status: 400 });
    }

    const rawItems: Array<{ id: string; qty: number }> = Array.isArray(body.items) ? body.items : [];
    const menuMap = new Map(MENU_ITEMS.map((item) => [item.id, item]));

    const verifiedItems: TableOrderItem[] = [];
    let subtotal = 0;

    for (const entry of rawItems) {
      const menuItem = menuMap.get(String(entry.id || ""));
      const qty = Math.min(20, Math.max(0, Math.floor(Number(entry.qty) || 0)));
      if (!menuItem || qty <= 0) continue;
      verifiedItems.push({
        id: menuItem.id,
        name: menuItem.name,
        qty,
        priceKsh: menuItem.priceKsh,
      });
      subtotal += menuItem.priceKsh * qty;
    }

    if (verifiedItems.length === 0) {
      return NextResponse.json({ error: "Add at least one dish before sending to the kitchen." }, { status: 400 });
    }

    const guestName = String(body.guestName || "").trim().slice(0, 80) || `Table ${tableNumber} Guest`;
    const kitchenNotes = String(body.kitchenNotes || "").trim().slice(0, 280) || null;
    const ticketCode = makeTicketCode(tableNumber);

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("restaurant_table_orders")
      .insert({
        ticket_code: ticketCode,
        table_number: tableNumber,
        guest_name: guestName,
        items: verifiedItems,
        subtotal_ksh: subtotal,
        status: "new",
        payment_status: "unpaid",
        split_count: 1,
        kitchen_notes: kitchenNotes,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ order: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not place table order." },
      { status: 500 }
    );
  }
}
