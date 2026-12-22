import { NextResponse } from "next/server";
import { getSupabaseServerClient, type SeatingZone } from "@/lib/supabase";
import { notifyN8nWebhook } from "@/lib/n8n";

const VALID_ZONES: SeatingZone[] = ["Garden Terrace", "Main Dining Room", "Private Chef's Table"];

function generateReservationCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `KTR-${num}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const supabase = getSupabaseServerClient();

    let query = supabase
      .from("restaurant_reservations")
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
    return NextResponse.json({ reservations: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load reservations" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const guestName = String(body.guest_name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const email = body.email ? String(body.email).trim() : null;
    const reservationDate = String(body.reservation_date ?? "").trim();
    const timeSlot = String(body.time_slot ?? "").trim();
    const partySize = Number(body.party_size ?? 2);
    const zone = String(body.zone ?? "Garden Terrace") as SeatingZone;
    const occasion = body.occasion ? String(body.occasion).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;
    const isPrivateEvent = Boolean(body.is_private_event);

    if (!guestName || !phone || !reservationDate || !timeSlot) {
      return NextResponse.json(
        { error: "Please provide guest name, phone number, date, and time slot." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(partySize) || partySize < 1 || partySize > 60) {
      return NextResponse.json({ error: "Party size must be between 1 and 60." }, { status: 400 });
    }
    if (!VALID_ZONES.includes(zone)) {
      return NextResponse.json({ error: "Invalid seating zone selected." }, { status: 400 });
    }

    const code = generateReservationCode();
    const supabase = getSupabaseServerClient();

    const { data, error } = await supabase
      .from("restaurant_reservations")
      .insert({
        code,
        guest_name: guestName,
        phone,
        email,
        reservation_date: reservationDate,
        time_slot: timeSlot,
        party_size: partySize,
        zone,
        occasion,
        notes,
        is_private_event: isPrivateEvent,
        status: "Pending",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const whatsappText = `Hello Karura Table! Confirming ${isPrivateEvent ? "private dining enquiry" : "table reservation"} ${code}: ${guestName} · ${partySize} guests · ${reservationDate} at ${timeSlot} (${zone}).${notes ? " Notes: " + notes : ""}`;

    void notifyN8nWebhook({
      event: "reservation.created",
      brand: "Karura Table",
      code,
      summary: `${code} | ${guestName} (${partySize} pax) | ${reservationDate} ${timeSlot} | ${zone}`,
      whatsappText,
      data: data as Record<string, unknown>,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ reservation: data, whatsappText }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create reservation" },
      { status: 500 }
    );
  }
}
