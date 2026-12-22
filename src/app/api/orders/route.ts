import { NextResponse } from "next/server";
import { getSupabaseServerClient, type OrderItemPayload } from "@/lib/supabase";
import { DELIVERY_ZONES, formatKsh } from "@/data/menu";
import { notifyN8nWebhook } from "@/lib/n8n";

function generateOrderCode(): string {
  const num = Math.floor(2000 + Math.random() * 7999);
  return `KTO-${num}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const supabase = getSupabaseServerClient();

    let query = supabase
      .from("restaurant_orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (status && status !== "All") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ orders: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const customerName = String(body.customer_name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const deliveryZoneLabel = String(body.delivery_zone ?? "Karen / Lang'ata").trim();
    const address = body.address ? String(body.address).trim() : null;
    const paymentMethod = String(body.payment_method ?? "M-Pesa Till").trim();
    const notes = body.notes ? String(body.notes).trim() : null;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !phone || rawItems.length === 0) {
      return NextResponse.json(
        { error: "Please include your name, phone number, and at least one menu item." },
        { status: 400 }
      );
    }

    const items: OrderItemPayload[] = rawItems.map((it: Record<string, unknown>) => ({
      id: String(it.id ?? ""),
      name: String(it.name ?? ""),
      qty: Math.max(1, Math.min(30, Number(it.qty ?? 1))),
      priceKsh: Math.max(0, Number(it.priceKsh ?? 0)),
    }));

    const subtotalKsh = items.reduce((sum, i) => sum + i.priceKsh * i.qty, 0);
    const matchedZone = DELIVERY_ZONES.find(
      (z) => z.label === deliveryZoneLabel || z.id === deliveryZoneLabel
    );
    const deliveryFeeKsh = matchedZone ? matchedZone.feeKsh : Number(body.delivery_fee_ksh ?? 250);
    const totalKsh = subtotalKsh + deliveryFeeKsh;
    const code = generateOrderCode();

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("restaurant_orders")
      .insert({
        code,
        customer_name: customerName,
        phone,
        delivery_zone: matchedZone ? matchedZone.label : deliveryZoneLabel,
        address,
        items,
        subtotal_ksh: subtotalKsh,
        delivery_fee_ksh: deliveryFeeKsh,
        total_ksh: totalKsh,
        payment_method: paymentMethod,
        notes,
        status: "New",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const itemLines = items.map((i) => `${i.qty}× ${i.name}`).join(", ");
    const whatsappText = `Hello Karura Table! Order ${code} for ${customerName}: ${itemLines}. Total: ${formatKsh(totalKsh)} (${matchedZone ? matchedZone.label : deliveryZoneLabel} · ${paymentMethod}).${address ? " Address: " + address : ""}`;

    void notifyN8nWebhook({
      event: "order.created",
      brand: "Karura Table",
      code,
      summary: `${code} | ${customerName} | ${formatKsh(totalKsh)} | ${itemLines}`,
      whatsappText,
      data: data as Record<string, unknown>,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ order: data, whatsappText }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order" },
      { status: 500 }
    );
  }
}
