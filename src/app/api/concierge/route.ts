import { NextResponse } from "next/server";
import { BRAND, DELIVERY_ZONES, MENU_ITEMS, PRIVATE_PACKAGES, SEATING_ZONES, formatKsh } from "@/data/menu";
import type { SeatingZone } from "@/lib/supabase";

export interface ConciergeAction {
  type: "prefill_reservation" | "open_menu" | "open_private_dining";
  label: string;
  zone?: SeatingZone;
  partySize?: number;
  timeSlot?: string;
  category?: string;
}

function buildFallbackReply(message: string): { reply: string; action?: ConciergeAction } {
  const q = message.toLowerCase();

  if (q.includes("private") || q.includes("12") || q.includes("10") || q.includes("event") || q.includes("buyout") || q.includes("board")) {
    return {
      reply:
        "For intimate gatherings of 8–14 guests, our Private Chef's Table offers a candlelit 5-course wood-fire tasting menu at KSh 6,500 per guest (optional wine pairing at +KSh 3,200/guest) with a dedicated chef and sommelier. For larger celebrations of 20–45 guests, our Garden Pergola Buyout starts from KSh 145,000. Would you like me to pre-fill the Private Dining enquiry for you?",
      action: {
        type: "prefill_reservation",
        label: "Reserve Private Chef's Table (12 guests)",
        zone: "Private Chef's Table",
        partySize: 12,
        timeSlot: "19:30",
      },
    };
  }

  if (q.includes("vegetarian") || q.includes("vegan") || q.includes("gluten") || q.includes("gf") || q.includes("allergen") || q.includes("dietary")) {
    const vGf = MENU_ITEMS.filter((i) => i.tags.includes("V") && i.tags.includes("GF"));
    const list = vGf.map((i) => `• ${i.name} (${formatKsh(i.priceKsh)})`).join("\n");
    return {
      reply: `We have thoughtful vegetarian and gluten-free dishes prepared in dedicated pans:\n${list}\n\nOur Hearth-Charred Cauliflower & Macadamia (KSh 1,950) and Charred Avocado & Roasted Heirloom Squash (KSh 1,650) are guest favourites. Just note any allergies on your booking and our kitchen will tailor the menu.`,
      action: {
        type: "open_menu",
        label: "Explore Vegetarian & GF Menu",
        category: "All",
      },
    };
  }

  if (q.includes("book") || q.includes("reserve") || q.includes("table") || q.includes("friday") || q.includes("terrace") || q.includes("garden")) {
    const isMain = q.includes("main") || q.includes("hearth") || q.includes("inside");
    const zone: SeatingZone = isMain ? "Main Dining Room" : "Garden Terrace";
    const timeSlot = q.includes("lunch") || q.includes("13") || q.includes("12") ? "13:30" : "19:30";
    return {
      reply: `I'd be delighted to hold a table in our ${zone} — ${SEATING_ZONES.find((z) => z.id === zone)?.ambiance} Dinner service runs 18:00–22:30 (lunch 12:00–15:00). Click below and I'll pre-select ${zone} at ${timeSlot} on the 3D dining map and reservation form.`,
      action: {
        type: "prefill_reservation",
        label: `Pre-fill ${zone} (${timeSlot})`,
        zone,
        partySize: 2,
        timeSlot,
      },
    };
  }

  if (q.includes("coffee") || q.includes("breakfast") || q.includes("bakery") || q.includes("pastry") || q.includes("morning")) {
    return {
      reply:
        "Our Coffee & Bakery bar opens at 08:00 daily until 17:00. We pour single-origin Nyeri AA Pour-Over Carafes (KSh 950) roasted weekly in Karen, Karen Garden Espresso Tonics (KSh 600), and bake Warm Cardamom & Acacia Honey Brioche (KSh 750) fresh every morning at 7:30 AM.",
      action: {
        type: "open_menu",
        label: "View Coffee & Bakery",
        category: "Coffee & Bakery",
      },
    };
  }

  if (q.includes("delivery") || q.includes("takeaway") || q.includes("order") || q.includes("westlands") || q.includes("karen") || q.includes("mpesa")) {
    const zones = DELIVERY_ZONES.map((z) => `• ${z.label}: ${z.feeKsh === 0 ? "Free" : formatKsh(z.feeKsh)} (${z.eta})`).join("\n");
    return {
      reply: `We deliver across Nairobi directly from our Karen kitchen with M-Pesa Till or Pay on Delivery:\n${zones}\n\nYou can build your takeaway bag directly from the menu below and receive an instant KTO tracking code.`,
      action: {
        type: "open_menu",
        label: "Order Takeaway & Delivery",
        category: "Wood-Fire Mains",
      },
    };
  }

  if (q.includes("recommend") || q.includes("dinner") || q.includes("two") || q.includes("wine") || q.includes("pairing") || q.includes("menu")) {
    return {
      reply:
        "For an unforgettable wood-fire dinner for two, I recommend starting with our Lake Naivasha Tilapia & Citrus Crudo (KSh 1,850) and Coconut & Lime Wood-Oven Flatbread (KSh 1,150), followed by the Tamarind Wood-Fired Short Rib (KSh 3,400) and Coastal Charred Octopus & Tiger Prawns (KSh 3,200). Pair with a chilled Stellenbosch Chenin Blanc Carafe (KSh 3,900) or our Smoked Tamarind Old Fashioned (KSh 1,450).",
      action: {
        type: "open_menu",
        label: "Browse Wood-Fire Mains",
        category: "Wood-Fire Mains",
      },
    };
  }

  return {
    reply: `Welcome to Karura Table on ${BRAND.address}. We're open daily for Coffee & Bakery (08:00–17:00), Lunch (12:00–15:00), and Wood-Fire Dinner (18:00–22:30). Ask me about dishes & KSh pricing, GF/vegetarian options, wine or Nyeri AA coffee pairings, private dining, or let me pre-fill a table on our 3D dining map.`,
    action: {
      type: "prefill_reservation",
      label: "Reserve a Table",
      zone: "Garden Terrace",
      partySize: 2,
      timeSlot: "19:30",
    },
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = String(body.message ?? "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const fallback = buildFallbackReply(message);
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (apiKey) {
      try {
        const menuContext = MENU_ITEMS.map(
          (i) => `${i.name} (${i.category}, ${formatKsh(i.priceKsh)}, tags: ${i.tags.join("/") || "none"}) — ${i.description}`
        ).join("\n");
        const systemPrompt = `You are the warm, refined Maitre D' AI Concierge for Karura Table, an upscale wood-fire kitchen, coffee bar, and garden dining room in Karen, Nairobi (${BRAND.address}, WhatsApp ${BRAND.whatsappDisplay}).
Keep replies concise (2–4 sentences), editorial, and helpful. Always quote exact KSh prices from the menu below.
Hours: Coffee & Bakery 08:00–17:00, Lunch 12:00–15:00, Dinner 18:00–22:30.
Zones: Garden Terrace (2–8 guests), Main Dining Room (2–6 guests), Private Chef's Table (8–14 guests).
Private packages: ${PRIVATE_PACKAGES.map((p) => `${p.name} (${p.guests}, ${p.priceLabel})`).join("; ")}.
Delivery: Karen/Lang'ata KSh 250, Westlands/Kilimani KSh 350, Pickup Free.
Menu:
${menuContext}`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\nGuest question: ${message}` }] }],
              generationConfig: { temperature: 0.5, maxOutputTokens: 280 },
            }),
            signal: AbortSignal.timeout(8000),
          }
        );

        if (res.ok) {
          const json = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) {
            return NextResponse.json({ reply: text, action: fallback.action, engine: "gemini" });
          }
        }
      } catch {
        // Fall through seamlessly to structured concierge engine
      }
    }

    return NextResponse.json({ reply: fallback.reply, action: fallback.action, engine: "concierge" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Concierge error" },
      { status: 500 }
    );
  }
}
