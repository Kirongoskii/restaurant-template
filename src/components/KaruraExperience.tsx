"use client";

import React, { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Plus,
  Minus,
  ShoppingBag,
  Calendar,
  Clock,
  Users,
  MapPin,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Menu as MenuIcon,
  X,
  Flame,
  Coffee,
  Utensils,
  Sparkles,
} from "lucide-react";
import {
  BRAND,
  MENU_CATEGORIES,
  MENU_ITEMS,
  PRIVATE_PACKAGES,
  SEATING_ZONES,
  TIME_SLOTS,
  formatKsh,
  type DietaryTag,
  type MenuCategory,
} from "@/data/menu";
import type { OrderItemPayload, SeatingZone } from "@/lib/supabase";
import type { ConciergeAction } from "@/app/api/concierge/route";
import OrderBagDrawer from "@/components/OrderBagDrawer";
import AiConcierge from "@/components/AiConcierge";

const DiningRoom3D = dynamic(() => import("@/components/DiningRoom3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center border border-hairline bg-[#F4EEE5] font-mono text-xs uppercase tracking-[0.18em] text-[#57534E]">
      Loading 3D Architectural Maquette…
    </div>
  ),
});

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

function downloadIcsFile(params: {
  code: string;
  date: string;
  timeSlot: string;
  zone: string;
  partySize: number;
}) {
  const cleanDate = params.date.replace(/-/g, "");
  const [hh, mm] = params.timeSlot.split(":");
  const start = `${cleanDate}T${hh || "19"}${mm || "30"}00`;
  const endHour = String(Math.min(23, Number(hh || 19) + 2)).padStart(2, "0");
  const end = `${cleanDate}T${endHour}${mm || "30"}00`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Karura Table//Nairobi//EN",
    "BEGIN:VEVENT",
    `UID:${params.code}@karuratable.co.ke`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:Karura Table Reservation (${params.code})`,
    `DESCRIPTION:Table for ${params.partySize} in ${params.zone}. Karen Road, Nairobi.`,
    `LOCATION:${BRAND.address}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `karura-table-${params.code}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function KaruraExperience() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Menu & Cart state
  const [activeCategory, setActiveCategory] = useState<MenuCategory>("All");
  const [dietaryFilter, setDietaryFilter] = useState<DietaryTag | "All">("All");
  const [bag, setBag] = useState<OrderItemPayload[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Reservation state (synced live with 3D maquette)
  const [selectedZone, setSelectedZone] = useState<SeatingZone>("Garden Terrace");
  const [resDate, setResDate] = useState(getDefaultDate);
  const [resTime, setResTime] = useState("19:30");
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [occasion, setOccasion] = useState("");
  const [resNotes, setResNotes] = useState("");
  const [resSubmitting, setResSubmitting] = useState(false);
  const [resError, setResError] = useState<string | null>(null);
  const [resReceipt, setResReceipt] = useState<{
    code: string;
    zone: string;
    date: string;
    timeSlot: string;
    partySize: number;
    whatsappText: string;
  } | null>(null);

  // Private Dining Enquiry state
  const [privName, setPrivName] = useState("");
  const [privPhone, setPrivPhone] = useState("");
  const [privEmail, setPrivEmail] = useState("");
  const [privDate, setPrivDate] = useState(getDefaultDate);
  const [privGuests, setPrivGuests] = useState(12);
  const [privPackage, setPrivPackage] = useState(PRIVATE_PACKAGES[0].name);
  const [privNotes, setPrivNotes] = useState("");
  const [privSubmitting, setPrivSubmitting] = useState(false);
  const [privReceipt, setPrivReceipt] = useState<{ code: string; whatsappText: string } | null>(null);
  const [privError, setPrivError] = useState<string | null>(null);

  const filteredMenu = useMemo(() => {
    return MENU_ITEMS.filter((item) => {
      const catOk = activeCategory === "All" || item.category === activeCategory;
      const dietOk = dietaryFilter === "All" || item.tags.includes(dietaryFilter);
      return catOk && dietOk;
    });
  }, [activeCategory, dietaryFilter]);

  const featuredDishes = useMemo(
    () => MENU_ITEMS.filter((m) => Boolean(m.image)).slice(0, 3),
    []
  );

  const bagCount = useMemo(() => bag.reduce((s, i) => s + i.qty, 0), [bag]);
  const bagSubtotal = useMemo(() => bag.reduce((s, i) => s + i.priceKsh * i.qty, 0), [bag]);

  const addToBag = (item: { id: string; name: string; priceKsh: number }) => {
    setBag((prev) => {
      const existing = prev.find((p) => p.id === item.id);
      if (existing) {
        return prev.map((p) => (p.id === item.id ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { id: item.id, name: item.name, priceKsh: item.priceKsh, qty: 1 }];
    });
  };

  const updateBagQty = (id: string, delta: number) => {
    setBag((prev) =>
      prev
        .map((p) => (p.id === id ? { ...p, qty: p.qty + delta } : p))
        .filter((p) => p.qty > 0)
    );
  };

  const getItemQty = (id: string) => bag.find((p) => p.id === id)?.qty ?? 0;

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const handleConciergeAction = (action: ConciergeAction) => {
    if (action.type === "prefill_reservation") {
      if (action.zone) setSelectedZone(action.zone);
      if (action.partySize) setPartySize(action.partySize);
      if (action.timeSlot) setResTime(action.timeSlot);
      if (action.occasion) setOccasion(action.occasion);
      flashToast("Pre-filled " + (action.zone || "table") + " on the reservation desk");
      document.getElementById("reserve")?.scrollIntoView({ behavior: "smooth" });
    } else if (action.type === "open_menu") {
      if (action.category && MENU_CATEGORIES.includes(action.category as MenuCategory)) {
        setActiveCategory(action.category as MenuCategory);
      }
      if (action.dietary) {
        setDietaryFilter(action.dietary);
      }
      document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
    } else if (action.type === "add_to_bag" && action.menuItemId) {
      const found = MENU_ITEMS.find((m) => m.id === action.menuItemId);
      if (found) {
        addToBag(found);
        flashToast("Added " + found.name + " to takeaway bag");
      }
    } else if (action.type === "open_private_dining") {
      document.getElementById("private-dining")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResError(null);
    setResSubmitting(true);

    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guest_name: guestName.trim(),
          phone: guestPhone.trim(),
          email: guestEmail.trim() || null,
          reservation_date: resDate,
          time_slot: resTime,
          party_size: partySize,
          zone: selectedZone,
          occasion: occasion.trim() || null,
          notes: resNotes.trim() || null,
          is_private_event: selectedZone === "Private Chef's Table" && partySize >= 8,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResError(data.error || "Unable to confirm reservation. Please try again.");
      } else {
        setResReceipt({
          code: data.reservation.code,
          zone: data.reservation.zone,
          date: data.reservation.reservation_date,
          timeSlot: data.reservation.time_slot,
          partySize: data.reservation.party_size,
          whatsappText: data.whatsappText,
        });
        setGuestName("");
        setGuestPhone("");
        setGuestEmail("");
        setOccasion("");
        setResNotes("");
      }
    } catch {
      setResError("Network error while booking your table. Please try again.");
    } finally {
      setResSubmitting(false);
    }
  };

  const handlePrivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrivError(null);
    setPrivSubmitting(true);

    try {
      const zone: SeatingZone =
        privPackage.includes("Garden") ? "Garden Terrace" : "Private Chef's Table";
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guest_name: privName.trim(),
          phone: privPhone.trim(),
          email: privEmail.trim() || null,
          reservation_date: privDate,
          time_slot: "19:30",
          party_size: privGuests,
          zone,
          occasion: privPackage,
          notes: privNotes.trim() || `Private dining enquiry — ${privPackage}`,
          is_private_event: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPrivError(data.error || "Could not submit enquiry.");
      } else {
        setPrivReceipt({ code: data.reservation.code, whatsappText: data.whatsappText });
        setPrivName("");
        setPrivPhone("");
        setPrivEmail("");
        setPrivNotes("");
      }
    } catch {
      setPrivError("Network error while submitting private dining enquiry.");
    } finally {
      setPrivSubmitting(false);
    }
  };

  const marqueeItems = [
    "Karen & Lang'ata Delivery · 30–45 min",
    "Westlands & Kilimani · 45–60 min",
    "Acacia Wood-Fire Hearth",
    "Weekly Small-Batch Nyeri AA Coffee",
    "Lamu Day-Boat Seafood",
    "Private Chef's Table · 8–14 Guests",
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Top Editorial Navbar */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-[#FAF7F2]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#" className="flex flex-col">
            <span className="font-serif text-2xl font-medium tracking-tight text-[#1C1917] leading-none">
              Karura Table
            </span>
            <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.22em] text-[#57534E]">
              Karen · Nairobi
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-xs font-medium uppercase tracking-[0.16em] text-[#57534E] md:flex">
            <a href="#menu" className="hover:text-[#A34828] transition-colors">
              Menu &amp; Order
            </a>
            <a href="#reserve" className="hover:text-[#A34828] transition-colors">
              The Rooms
            </a>
            <a href="#private-dining" className="hover:text-[#A34828] transition-colors">
              Private Dining
            </a>
            <Link href="/admin" className="hover:text-[#A34828] transition-colors">
              Ops Desk
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConciergeOpen(true)}
              aria-label="Open Maître D' AI Concierge"
              className="flex items-center gap-1.5 border border-hairline bg-[#FAF7F2] px-2.5 sm:px-3 py-2 text-xs font-medium tracking-[0.1em] uppercase text-[#1C1917] hover:border-[#A34828] hover:text-[#A34828] transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#A34828]" />
              <span className="hidden sm:inline">Maître D&apos;</span>
            </button>
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label="Open takeaway bag"
              className="relative flex items-center gap-2 border border-hairline bg-[#F1EAE0] px-3 py-2 text-xs font-medium tracking-[0.1em] uppercase text-[#1C1917] hover:border-[#A34828] transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#A34828]" />
              <span className="hidden sm:inline">Bag</span>
              <span className="font-mono text-[11px] text-[#A34828]">({bagCount})</span>
            </button>
            <a
              href="#reserve"
              className="hidden bg-[#1C1917] px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2] hover:bg-[#A34828] transition-colors sm:inline-block"
            >
              Reserve
            </a>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center border border-hairline md:hidden cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-hairline bg-[#FAF7F2] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-xs font-medium uppercase tracking-[0.16em]">
              <a href="#menu" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                Menu &amp; Takeaway
              </a>
              <a href="#reserve" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                3D Table Reservations
              </a>
              <a href="#private-dining" onClick={() => setMobileNavOpen(false)} className="py-1.5">
                Private Dining
              </a>
              <Link href="/admin" onClick={() => setMobileNavOpen(false)} className="py-1.5 text-[#A34828]">
                Live Kitchen Ops (/admin)
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Editorial Hero — crafted to frame crisply above the fold on 1024x540 & 390x844 */}
      <section className="border-b border-hairline">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 px-4 py-7 sm:px-6 md:grid-cols-12 md:gap-8 md:py-10">
          <div className="animate-editorial md:col-span-6 lg:col-span-5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#3F523B]">
              <span className="h-2 w-2 rounded-full bg-[#3F523B] animate-ember" />
              <span>Open Daily · Karen Road, Nairobi</span>
            </div>

            <h1 className="mt-3 font-serif text-4xl font-normal leading-[1.05] tracking-tight text-[#1C1917] sm:text-5xl lg:text-[3.45rem]">
              Wood-fire hearth,{" "}
              <em className="italic text-[#A34828]">garden table</em> &amp; Nyeri coffee.
            </h1>

            <p className="mt-3.5 max-w-md text-sm leading-relaxed text-[#57534E]">
              Seasonal Kenyan produce cooked over acacia embers in a sunlit Karen garden room.
              Choose your room—garden terrace, open hearth, or private cellar—or order straight from the pass.
            </p>

            {/* Primary CTAs — matched widths on mobile */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
              <a
                href="#reserve"
                className="inline-flex items-center justify-center gap-2 bg-[#1C1917] px-4 sm:px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#FAF7F2] hover:bg-[#A34828] transition-colors"
              >
                <span>Reserve</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <a
                href="#menu"
                className="inline-flex items-center justify-center gap-2 border border-[#1C1917] bg-transparent px-4 sm:px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#1C1917] hover:bg-[#F1EAE0] transition-colors"
              >
                <span>Takeaway</span>
              </a>
            </div>

            {/* Compact Service Hours Ledger */}
            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-hairline pt-4">
              {BRAND.hours.map((h) => (
                <div key={h.service}>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#A34828]">
                    {h.service}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#1C1917]">{h.time}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="animate-editorial md:col-span-6 lg:col-span-7">
            <div className="relative overflow-hidden border border-hairline bg-[#F1EAE0]">
              <img
                src="/images/hero-dining.webp"
                alt="Sunlit cedar garden dining room at Karura Table in Karen, Nairobi"
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between border-t border-hairline bg-[#FAF7F2] px-4 py-2.5 text-[11px] text-[#57534E]">
                <span className="font-serif italic text-sm text-[#1C1917]">
                  The Garden Dining Room, Karen
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#3F523B]">
                  Coffee · Lunch · Hearth Dinner
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nairobi Route & Provenance Ticker */}
      <div className="overflow-hidden border-b border-hairline bg-[#F1EAE0] py-2.5">
        <div className="animate-marquee gap-10 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.18em] text-[#57534E]">
          {[...marqueeItems, ...marqueeItems].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-10">
              <span>{item}</span>
              <span className="text-[#A34828]">·</span>
            </span>
          ))}
        </div>
      </div>

      {/* Editorial Provenance & Hearth Philosophy */}
      <section className="border-b border-hairline bg-[#FAF7F2] py-12 sm:py-14">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 md:grid-cols-12 md:items-start">
          <div className="md:col-span-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#A34828]">
              Kitchen Philosophy · Karen Road
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-[2.15rem] leading-[1.12] text-[#1C1917]">
              Cooked slowly over dry acacia, poured fresh from{" "}
              <em className="italic text-[#3F523B]">highland harvests</em>.
            </h2>
          </div>
          <div className="md:col-span-7 md:border-l md:border-hairline md:pl-8">
            <p className="text-sm leading-relaxed text-[#57534E]">
              Every morning at 6:30 AM we light the brick hearth with seasoned Rift Valley acacia
              and pull our first washed Nyeri AA espresso. By noon, line-caught Lamu octopus,
              Naivasha tilapia, and heirloom Karen greens hit the pass—served unhurriedly beneath
              indigenous ferns.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-hairline pt-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A34828]">Rift Valley</p>
                <p className="mt-1 font-serif text-base text-[#1C1917]">Pasture Beef &amp; Lamb</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A34828]">Lamu Coast</p>
                <p className="mt-1 font-serif text-base text-[#1C1917]">Day-Boat Catch</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A34828]">Nyeri 1,850m</p>
                <p className="mt-1 font-serif text-base text-[#1C1917]">Weekly AA Roasts</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Signature Triptych */}
      <section className="border-b border-hairline py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A34828]">
                01 / From the Hearth &amp; Roastery
              </p>
              <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#1C1917]">
                Three kitchens under one cedar roof
              </h2>
            </div>
            <p className="max-w-sm text-sm text-[#57534E]">
              Every plate starts with small-holder Rift Valley farms, Lamu day-boats, and weekly
              high-altitude Nyeri AA roasts.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {featuredDishes.map((dish, i) => {
              const Icon = i === 0 ? Flame : i === 1 ? Utensils : Coffee;
              const qty = getItemQty(dish.id);
              return (
                <article
                  key={dish.id}
                  className="group flex flex-col border border-hairline bg-[#FAF7F2] transition-colors hover:border-[#A34828]/50"
                >
                  <div className="overflow-hidden border-b border-hairline bg-[#F1EAE0]">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#3F523B]">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 text-[#A34828]" />
                        {dish.category}
                      </span>
                      <span className="text-[#1C1917] font-medium">{formatKsh(dish.priceKsh)}</span>
                    </div>
                    <h3 className="mt-2.5 font-serif text-2xl leading-snug text-[#1C1917]">
                      {dish.name}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-[#57534E]">
                      {dish.description}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-hairline pt-4">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#78716C]">
                        {dish.tags.join(" · ")}
                      </span>
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => addToBag(dish)}
                          className="inline-flex items-center gap-1.5 border border-[#1C1917] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Add to Bag
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2 border border-[#A34828] bg-[#F1EAE0] px-2 py-1">
                          <button
                            type="button"
                            onClick={() => updateBagQty(dish.id, -1)}
                            aria-label={`Decrease ${dish.name}`}
                            className="p-0.5 hover:text-[#A34828] cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-mono text-xs">{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateBagQty(dish.id, 1)}
                            aria-label={`Increase ${dish.name}`}
                            className="p-0.5 hover:text-[#A34828] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Menu & Live Takeaway Cart (#menu) */}
      <section id="menu" className="border-b border-hairline bg-[#F1EAE0]/45 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A34828]">
                02 / Seasonal Menu &amp; Takeaway
              </p>
              <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#1C1917]">
                Dine in Karen or order to your door
              </h2>
            </div>

            {/* Dietary filter */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mr-1">
                Filter:
              </span>
              {(["All", "Signature", "GF", "V"] as const).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setDietaryFilter(tag)}
                  className={`border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    dietaryFilter === tag
                      ? "border-[#3F523B] bg-[#3F523B] text-[#FAF7F2]"
                      : "border-hairline bg-[#FAF7F2] text-[#57534E] hover:border-[#1C1917]"
                  }`}
                >
                  {tag === "All" ? "All Dishes" : tag === "V" ? "Vegetarian (V)" : tag}
                </button>
              ))}
            </div>
          </div>

          {/* Category underlined editorial tabs */}
          <div className="mt-6 flex gap-6 overflow-x-auto border-b border-hairline pb-0.5">
            {MENU_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 border-b-2 pb-3 text-xs font-medium uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                    active
                      ? "border-[#A34828] text-[#1C1917]"
                      : "border-transparent text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Two-column editorial menu ledger */}
          <div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
            {filteredMenu.map((item) => {
              const qty = getItemQty(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between border-b border-hairline pb-5"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-serif text-xl sm:text-2xl text-[#1C1917]">
                        {item.name}
                      </h3>
                      <span className="shrink-0 font-mono text-sm font-medium text-[#A34828]">
                        {formatKsh(item.priceKsh)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                      {item.description}
                    </p>
                    {item.pairing && (
                      <p className="mt-1.5 font-serif italic text-xs text-[#3F523B]">
                        {item.pairing}
                      </p>
                    )}
                  </div>

                  <div className="mt-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#78716C]">
                        {item.category}
                      </span>
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className="border border-hairline bg-[#FAF7F2] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#3F523B]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => addToBag(item)}
                        className="inline-flex items-center gap-1 border border-hairline bg-[#FAF7F2] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#1C1917] hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2.5 border border-[#A34828] bg-[#FAF7F2] px-2.5 py-1">
                        <button
                          type="button"
                          onClick={() => updateBagQty(item.id, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="hover:text-[#A34828] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-mono text-xs font-medium">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateBagQty(item.id, 1)}
                          aria-label={`Add one ${item.name}`}
                          className="hover:text-[#A34828] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive 3D Dining Map + Table Reservations (#reserve) */}
      <section id="reserve" className="border-b border-hairline py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="border-b border-hairline pb-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A34828]">
              03 / Table Reservations &amp; 3D Spatial Floorplan
            </p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#1C1917]">
              Choose your room before you arrive
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
              Explore our sunlit Garden Terrace, open-hearth Main Dining Room, or candlelit Private
              Chef&apos;s Table in 3D. Selecting a zone updates your reservation instantaneously.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Interactive Three.js 3D Architectural Dining Room Map */}
            <div className="lg:col-span-7">
              <DiningRoom3D selectedZone={selectedZone} onSelectZone={setSelectedZone} />
            </div>

            {/* Right: Live Reservation Form synced to 3D map */}
            <div className="lg:col-span-5">
              <div className="border border-hairline bg-[#F1EAE0]/55 p-6">
                <div className="flex items-center justify-between border-b border-hairline pb-3.5">
                  <h3 className="font-serif text-2xl text-[#1C1917]">Reserve a Table</h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#3F523B]">
                    Instant Code
                  </span>
                </div>

                {resReceipt ? (
                  <div className="mt-5 space-y-4">
                    <div className="flex items-center gap-2 text-[#3F523B]">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="font-mono text-xs uppercase tracking-[0.16em]">
                        Table Request Logged
                      </span>
                    </div>
                    <p className="font-serif text-3xl text-[#1C1917]">
                      Ref{" "}
                      <span className="font-mono text-2xl text-[#A34828]">{resReceipt.code}</span>
                    </p>
                    <div className="border-y border-hairline py-3 text-sm text-[#57534E] space-y-1">
                      <p>
                        <strong className="text-[#1C1917]">Zone:</strong> {resReceipt.zone}
                      </p>
                      <p>
                        <strong className="text-[#1C1917]">Date &amp; Time:</strong>{" "}
                        {resReceipt.date} at {resReceipt.timeSlot}
                      </p>
                      <p>
                        <strong className="text-[#1C1917]">Party:</strong> {resReceipt.partySize}{" "}
                        guests
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <a
                        href={`https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(resReceipt.whatsappText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 bg-[#3F523B] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2] hover:bg-[#2F3F2C] transition-colors"
                      >
                        <span>WhatsApp Confirm</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadIcsFile(resReceipt)}
                        className="border border-hairline bg-[#FAF7F2] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                      >
                        Add to Calendar
                      </button>
                      <button
                        type="button"
                        onClick={() => setResReceipt(null)}
                        className="text-xs underline text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      >
                        Book another table
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleReservationSubmit} className="mt-5 space-y-4">
                    {/* Synced Zone Selector */}
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                        Seating Zone (Synced with 3D Map)
                      </label>
                      <select
                        value={selectedZone}
                        onChange={(e) => setSelectedZone(e.target.value as SeatingZone)}
                        className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                      >
                        {SEATING_ZONES.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.shortLabel} ({z.capacity})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          <Calendar className="h-3 w-3 text-[#A34828]" /> Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={resDate}
                          onChange={(e) => setResDate(e.target.value)}
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          <Clock className="h-3 w-3 text-[#A34828]" /> Time *
                        </label>
                        <select
                          value={resTime}
                          onChange={(e) => setResTime(e.target.value)}
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          <Users className="h-3 w-3 text-[#A34828]" /> Guests *
                        </label>
                        <select
                          value={partySize}
                          onChange={(e) => setPartySize(Number(e.target.value))}
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        >
                          {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? "Guest" : "Guests"}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Occasion
                        </label>
                        <input
                          type="text"
                          value={occasion}
                          onChange={(e) => setOccasion(e.target.value)}
                          placeholder="Birthday, Lunch…"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Your name"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Phone / WhatsApp *
                        </label>
                        <input
                          type="tel"
                          required
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="+254 7XX XXX XXX"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Email (Optional)
                        </label>
                        <input
                          type="email"
                          value={guestEmail}
                          onChange={(e) => setGuestEmail(e.target.value)}
                          placeholder="you@domain.co.ke"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Dietary / Seating Notes
                        </label>
                        <input
                          type="text"
                          value={resNotes}
                          onChange={(e) => setResNotes(e.target.value)}
                          placeholder="Allergies, high chair…"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                    </div>

                    {resError && <p className="text-xs text-[#A34828]">{resError}</p>}

                    <button
                      type="submit"
                      disabled={resSubmitting}
                      className="w-full bg-[#1C1917] py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#FAF7F2] hover:bg-[#A34828] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {resSubmitting ? "Confirming Table…" : `Confirm ${selectedZone} Table`}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Private Dining & Events (#private-dining) */}
      <section id="private-dining" className="border-b border-hairline bg-[#1C1917] text-[#FAF7F2] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E8C59B]">
                04 / Private Dining &amp; Gatherings
              </p>
              <h2 className="mt-2 font-serif text-3xl sm:text-5xl leading-tight text-[#FAF7F2]">
                The Chef&apos;s Table &amp; Garden Buyouts
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#D6D3D1]">
                Host executive board dinners, investor evenings, or milestone celebrations around
                our candlelit walnut table or across the entire cedar garden pergola.
              </p>

              <div className="mt-6 overflow-hidden border border-[#FAF7F2]/15">
                <img
                  src="/images/private-dining.webp"
                  alt="Candlelit Private Chef's Table at Karura Table in Karen, Nairobi"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {PRIVATE_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.name}
                    className="border border-[#FAF7F2]/15 bg-[#FAF7F2]/[0.03] p-4"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E8C59B]">
                      {pkg.guests} · {pkg.priceLabel}
                    </p>
                    <h3 className="mt-1.5 font-serif text-xl text-[#FAF7F2]">{pkg.name}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D6D3D1]">
                      {pkg.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="border border-[#FAF7F2]/15 bg-[#FAF7F2] p-6 text-[#1C1917] sm:p-7">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A34828]">
                  Direct Event Concierge
                </p>
                <h3 className="mt-1 font-serif text-3xl text-[#1C1917]">
                  Enquire for Private Dining
                </h3>

                {privReceipt ? (
                  <div className="mt-5 space-y-4 border-t border-hairline pt-5">
                    <div className="flex items-center gap-2 text-[#3F523B]">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="font-mono text-xs uppercase tracking-[0.16em]">
                        Private Event Logged · {privReceipt.code}
                      </span>
                    </div>
                    <p className="text-sm text-[#57534E]">
                      Our Events Manager has received your enquiry in the live ops desk and will
                      send a bespoke menu proposal within 2 hours.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={`https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(privReceipt.whatsappText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 bg-[#3F523B] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2]"
                      >
                        Message Events Desk on WhatsApp
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setPrivReceipt(null)}
                        className="text-xs underline text-[#57534E] cursor-pointer"
                      >
                        Send another enquiry
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handlePrivateSubmit} className="mt-5 space-y-4">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                        Package
                      </label>
                      <select
                        value={privPackage}
                        onChange={(e) => setPrivPackage(e.target.value)}
                        className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                      >
                        {PRIVATE_PACKAGES.map((p) => (
                          <option key={p.name} value={p.name}>
                            {p.name} ({p.priceLabel})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Preferred Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={privDate}
                          onChange={(e) => setPrivDate(e.target.value)}
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Estimated Guests *
                        </label>
                        <input
                          type="number"
                          min={6}
                          max={60}
                          required
                          value={privGuests}
                          onChange={(e) => setPrivGuests(Number(e.target.value))}
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Host Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={privName}
                          onChange={(e) => setPrivName(e.target.value)}
                          placeholder="e.g. Amina Hassan"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                          Phone / WhatsApp *
                        </label>
                        <input
                          type="tel"
                          required
                          value={privPhone}
                          onChange={(e) => setPrivPhone(e.target.value)}
                          placeholder="+254 7XX XXX XXX"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                        Email &amp; Menu Preferences
                      </label>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                          type="email"
                          value={privEmail}
                          onChange={(e) => setPrivEmail(e.target.value)}
                          placeholder="host@company.co.ke"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={privNotes}
                          onChange={(e) => setPrivNotes(e.target.value)}
                          placeholder="Wine pairing, dietary notes…"
                          className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                        />
                      </div>
                    </div>

                    {privError && <p className="text-xs text-[#A34828]">{privError}</p>}

                    <button
                      type="submit"
                      disabled={privSubmitting}
                      className="w-full bg-[#A34828] py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#FAF7F2] hover:bg-[#86381D] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {privSubmitting ? "Sending Enquiry…" : "Request Private Dining Proposal"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Footer */}
      <footer className="bg-[#FAF7F2] py-12">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="font-serif text-3xl text-[#1C1917]">Karura Table</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#57534E]">
              Wood-fire kitchen, Kenyan AA coffee bar, and indigenous garden dining room on Karen
              Road, Nairobi.
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-[#57534E]">
              <MapPin className="h-3.5 w-3.5 text-[#A34828]" />
              {BRAND.address}
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A34828]">
              Service Hours
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-[#57534E]">
              {BRAND.hours.map((h) => (
                <li key={h.service} className="flex justify-between gap-4">
                  <span>{h.service}</span>
                  <span className="font-mono text-xs text-[#1C1917]">{h.time}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A34828]">
              Direct Contact &amp; Ops
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[#57534E]">
              <li>
                <a
                  href={`https://wa.me/${BRAND.whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#A34828] transition-colors"
                >
                  WhatsApp: {BRAND.whatsappDisplay}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${BRAND.email}`}
                  className="hover:text-[#A34828] transition-colors"
                >
                  {BRAND.email}
                </a>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="font-mono text-xs uppercase tracking-[0.12em] text-[#3F523B] hover:underline"
                >
                  Kitchen &amp; Reservations Ops →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-6xl flex-col items-start justify-between gap-2 border-t border-hairline px-4 pt-6 text-xs text-[#78716C] sm:flex-row sm:items-center sm:px-6">
          <span>© {new Date().getFullYear()} Karura Table · Karen, Nairobi</span>
          <span>
            Premium Hospitality Flagship by{" "}
            <a
              href="https://origin-technologies.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1C1917] underline hover:text-[#A34828]"
            >
              Origin Technologies
            </a>
          </span>
        </div>
      </footer>

      {/* Sticky Bottom Takeaway Bag Bar (only shown when items are in bag) */}
      {bagCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-[#1C1917] px-4 py-3 text-[#FAF7F2] shadow-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShoppingBag className="h-4 w-4 text-[#E8C59B]" />
              <span className="text-xs sm:text-sm">
                <strong className="font-mono">{bagCount}</strong>{" "}
                {bagCount === 1 ? "item" : "items"} in takeaway bag ·{" "}
                <strong className="font-mono text-[#E8C59B]">{formatKsh(bagSubtotal)}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="bg-[#A34828] px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2] hover:bg-[#86381D] transition-colors cursor-pointer"
            >
              Checkout
            </button>
          </div>
        </div>
      )}

      {/* Subtle Action Toast */}
      {toastMsg && (
        <div className={"fixed left-1/2 -translate-x-1/2 z-50 border border-[#FAF7F2]/20 bg-[#1C1917] px-4 py-2.5 font-mono text-xs text-[#FAF7F2] shadow-xl " + (bagCount > 0 ? "bottom-18" : "bottom-5")}>
          {toastMsg}
        </div>
      )}

      {/* Drawers */}
      <OrderBagDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        items={bag}
        onUpdateQty={updateBagQty}
        onQuickAdd={(item) => addToBag(item)}
        onClearBag={() => setBag([])}
      />

      <AiConcierge
        open={conciergeOpen}
        onOpenChange={setConciergeOpen}
        onAction={handleConciergeAction}
        hasStickyBar={bagCount > 0}
        showFloatingTrigger={false}
      />
    </div>
  );
}
