import { NextResponse } from "next/server";
import { BRAND, DELIVERY_ZONES, MENU_ITEMS, PRIVATE_PACKAGES, SEATING_ZONES, formatKsh, type DietaryTag } from "@/data/menu";
import type { SeatingZone } from "@/lib/supabase";

export interface ConciergeAction {
  type: "prefill_reservation" | "open_menu" | "open_private_dining" | "add_to_bag";
  label: string;
  zone?: SeatingZone;
  partySize?: number;
  timeSlot?: string;
  occasion?: string;
  category?: string;
  dietary?: DietaryTag | "All";
  menuItemId?: string;
}

function extractPartySize(q: string): number | undefined {
  const m = q.match(/(?:for|of|party of|table for|guests?|people)\s*(\d{1,2})/i) || q.match(/(\d{1,2})\s*(?:guests?|people|pax)/i);
  if (m) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 45) return n;
  }
  if (q.includes("for two") || q.includes("couple") || q.includes("date night")) return 2;
  if (q.includes("for four")) return 4;
  return undefined;
}

function extractOccasion(q: string): string | undefined {
  if (q.includes("anniversary")) return "Anniversary Dinner";
  if (q.includes("birthday")) return "Birthday Celebration";
  if (q.includes("proposal") || q.includes("engagement")) return "Engagement Dinner";
  if (q.includes("business") || q.includes("board") || q.includes("client") || q.includes("corporate")) return "Business Dining";
  if (q.includes("date")) return "Date Night";
  return undefined;
}

function extractZone(q: string, partySize?: number): SeatingZone | undefined {
  if (q.includes("private") || q.includes("chef's table") || q.includes("chefs table") || q.includes("cellar") || (partySize && partySize >= 8 && partySize <= 14)) {
    return "Private Chef's Table";
  }
  if (q.includes("terrace") || q.includes("garden") || q.includes("outside") || q.includes("outdoor") || q.includes("pergola")) {
    return "Garden Terrace";
  }
  if (q.includes("hearth") || q.includes("main") || q.includes("inside") || q.includes("indoor") || q.includes("dining room")) {
    return "Main Dining Room";
  }
  return undefined;
}

function extractTimeSlot(q: string): string {
  if (q.includes("12:00") || q.includes("noon")) return "12:00";
  if (q.includes("13:00") || q.includes("1pm") || q.includes("1 pm") || q.includes("lunch")) return "13:00";
  if (q.includes("18:00") || q.includes("6pm") || q.includes("6 pm")) return "18:00";
  if (q.includes("19:00") || q.includes("7pm") || q.includes("7 pm")) return "19:00";
  if (q.includes("20:00") || q.includes("8pm") || q.includes("8 pm")) return "20:00";
  if (q.includes("21:00") || q.includes("9pm") || q.includes("9 pm")) return "21:00";
  return "19:30";
}

function buildHospitalityReply(message: string): { reply: string; actions: ConciergeAction[]; action?: ConciergeAction } {
  const q = message.toLowerCase();
  const partySize = extractPartySize(q);
  const occasion = extractOccasion(q);
  const explicitZone = extractZone(q, partySize);
  const timeSlot = extractTimeSlot(q);

  const wantsVeg = q.includes("vegetarian") || q.includes("vegan") || q.includes("plant") || q.includes("meatless");
  const wantsGf = q.includes("gluten") || q.includes("gf") || q.includes("celiac") || q.includes("allergen") || q.includes("dietary");
  const wantsBooking = Boolean(
    explicitZone || partySize || occasion || q.includes("book") || q.includes("reserve") || q.includes("table") || q.includes("friday") || q.includes("saturday") || q.includes("tonight")
  );
  const wantsPrivate = q.includes("private") || q.includes("buyout") || q.includes("event") || (partySize !== undefined && partySize >= 8);

  const actions: ConciergeAction[] = [];
  const paragraphs: string[] = [];

  // 1. Dietary / Vegetarian / GF recommendations
  if (wantsVeg || wantsGf) {
    const tag: DietaryTag = wantsVeg ? "V" : "GF";
    const matches = MENU_ITEMS.filter((i) =>
      wantsVeg && wantsGf ? i.tags.includes("V") && i.tags.includes("GF") : i.tags.includes(tag)
    );
    const featured = matches.slice(0, 3);
    const list = featured.map((i) => "• " + i.name + " (" + formatKsh(i.priceKsh) + ")").join("\n");
    paragraphs.push(
      "Our kitchen prepares dedicated " +
        (wantsVeg && wantsGf ? "vegetarian & gluten-free" : wantsVeg ? "vegetarian" : "gluten-free") +
        " wood-fire plates:\n" +
        list +
        "\nFor an evening celebration, our Hearth-Charred Cauliflower & Macadamia pairs wonderfully with a chilled carafe of Stellenbosch Chenin Blanc."
    );
    actions.push({
      type: "open_menu",
      label: wantsVeg ? "Filter Vegetarian Menu" : "Filter Gluten-Free Menu",
      category: "All",
      dietary: tag,
    });
    const cauli = MENU_ITEMS.find((i) => i.id === "hearth-cauliflower");
    if (cauli) {
      actions.push({
        type: "add_to_bag",
        label: "+ Add " + cauli.name,
        menuItemId: cauli.id,
      });
    }
  }

  // 2. Private Dining & Large Parties
  if (wantsPrivate && !wantsVeg) {
    const guests = partySize ?? 12;
    paragraphs.push(
      "For " +
        guests +
        " guests, our candlelit Private Chef's Table seats 8–14 with a 5-course wood-fire tasting menu at KSh 6,500 per guest (sommelier wine pairing +KSh 3,200). For 20–45 guests, our Garden Pergola Buyout starts from KSh 145,000."
    );
    actions.push({
      type: "prefill_reservation",
      label: "Pre-fill Chef's Table · " + guests + " Guests",
      zone: "Private Chef's Table",
      partySize: guests,
      timeSlot,
      occasion: occasion || "Private Dining",
    });
    actions.push({
      type: "open_private_dining",
      label: "Open Private Dining Enquiry",
    });
  } else if (wantsBooking) {
    // 3. Regular reservation intent (including combined with dietary!)
    const zone: SeatingZone = explicitZone ?? "Garden Terrace";
    const guests = partySize ?? 2;
    const zoneMeta = SEATING_ZONES.find((z) => z.id === zone);
    const occText = occasion ? " for your " + occasion.toLowerCase() : "";
    paragraphs.push(
      "For " +
        guests +
        " guests" +
        occText +
        ", our " +
        zone +
        " is ideal — " +
        (zoneMeta?.ambiance || "warm and sunlit") +
        " I can pre-select " +
        zone +
        " at " +
        timeSlot +
        " on the architectural map and reservation desk right now."
    );
    actions.unshift({
      type: "prefill_reservation",
      label: "Pre-fill " + zone + " · " + guests + " Guests" + (occasion ? " (" + occasion + ")" : ""),
      zone,
      partySize: guests,
      timeSlot,
      occasion,
    });
  }

  // 4. Coffee & Bakery
  if (paragraphs.length === 0 && (q.includes("coffee") || q.includes("breakfast") || q.includes("bakery") || q.includes("pastry") || q.includes("morning"))) {
    paragraphs.push(
      "Our Coffee & Bakery bar opens at 08:00 daily until 17:00. We pour single-origin Nyeri AA Pour-Over Carafes (KSh 950) roasted weekly in Karen, Karen Garden Espresso Tonics (KSh 600), and bake Warm Cardamom & Acacia Honey Brioche (KSh 750) fresh at 7:30 AM."
    );
    actions.push({ type: "open_menu", label: "View Coffee & Bakery", category: "Coffee & Bakery" });
    actions.push({ type: "add_to_bag", label: "+ Add Nyeri AA Pour-Over", menuItemId: "nyeri-pour-over" });
  }

  // 5. Delivery / Takeaway / M-Pesa
  if (paragraphs.length === 0 && (q.includes("delivery") || q.includes("takeaway") || q.includes("order") || q.includes("westlands") || q.includes("karen") || q.includes("mpesa") || q.includes("m-pesa"))) {
    const zones = DELIVERY_ZONES.map((z) => "• " + z.label + " (" + z.eta + ") — " + (z.feeKsh === 0 ? "Free" : formatKsh(z.feeKsh))).join("\n");
    paragraphs.push(
      "We dispatch hot wood-fire takeaway directly from our Karen pass:\n" +
        zones +
        "\nPay seamlessly via M-Pesa Till or on delivery/pickup."
    );
    actions.push({ type: "open_menu", label: "Browse Takeaway Menu", category: "All" });
  }

  // 6. Default Sommelier / Wood-Fire Dinner Recommendation
  if (paragraphs.length === 0) {
    paragraphs.push(
      "For an unforgettable wood-fire dinner for two, I recommend starting with our Lake Naivasha Tilapia & Citrus Crudo (KSh 1,850), followed by the 12-hour Tamarind Wood-Fired Short Rib (KSh 3,400) and Coastal Charred Octopus & Tiger Prawns (KSh 3,200). Pair with a carafe of Stellenbosch Chenin Blanc (KSh 3,900) or our Smoked Tamarind Old Fashioned (KSh 1,450)."
    );
    actions.push({ type: "add_to_bag", label: "+ Add Tamarind Short Rib", menuItemId: "tamarind-short-rib" });
    actions.push({
      type: "prefill_reservation",
      label: "Reserve Main Dining Room · 2 Guests",
      zone: "Main Dining Room",
      partySize: 2,
      timeSlot: "19:30",
    });
  }

  return {
    reply: paragraphs.join("\n\n"),
    actions,
    action: actions[0],
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const fallback = buildHospitalityReply(message);

    // Optional OpenAI / OpenRouter enhancement when API key is configured
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey) {
      try {
        const menuSummary = MENU_ITEMS.map((m) => m.name + " (" + m.category + ", " + formatKsh(m.priceKsh) + ", tags: " + (m.tags.join(",") || "none") + ")").join("; ");
        const privSummary = PRIVATE_PACKAGES.map((p) => p.name + " (" + p.guests + ", " + p.priceLabel + ")").join("; ");
        const sysPrompt =
          "You are the Maître D' and Sommelier at " +
          BRAND.name +
          ", an upscale sunlit wood-fire restaurant and Nyeri AA coffee bar on Karen Road, Nairobi. " +
          "Be warm, concise (2-4 sentences), genuinely hospitality-grade, and never robotic. " +
          "Menu: " + menuSummary + ". Private dining: " + privSummary + ". Hours: Coffee 08:00-17:00, Lunch 12:00-15:00, Dinner 18:00-22:30.";

        const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + apiKey,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: 0.6,
            max_tokens: 220,
            messages: [
              { role: "system", content: sysPrompt },
              { role: "user", content: message },
            ],
          }),
        });
        if (aiRes.ok) {
          const aiJson = await aiRes.json();
          const text = aiJson?.choices?.[0]?.message?.content?.trim();
          if (text) {
            return NextResponse.json({ reply: text, actions: fallback.actions, action: fallback.action });
          }
        }
      } catch {
        // Fall through cleanly to hospitality engine
      }
    }

    return NextResponse.json(fallback);
  } catch {
    return NextResponse.json({ error: "Could not process concierge request" }, { status: 500 });
  }
}
