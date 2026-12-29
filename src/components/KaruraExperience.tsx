"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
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
import { MobileStickyCta } from "@/components/MobileStickyCta";
import AiConcierge from "@/components/AiConcierge";
import EditorialReveal from "@/components/EditorialReveal";

const DiningRoom3D = dynamic(() => import("@/components/DiningRoom3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[480px] items-center justify-center border border-[#F6F0E6]/15 bg-[#121613] font-mono text-[13px] text-[#F6F0E6]/60 font-medium">
      Loading dining rooms…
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
  const [scrolled, setScrolled] = useState(false);

  // Menu & Cart state
  const [activeCategory, setActiveCategory] = useState<MenuCategory>("All");
  const [dietaryFilter, setDietaryFilter] = useState<DietaryTag | "All">("All");
  const [bag, setBag] = useState<OrderItemPayload[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeMoodIdx, setActiveMoodIdx] = useState<number>(0);

  // Reservation state (synced live with Hero Strip & 3D maquette)
  const [selectedZone, setSelectedZone] = useState<SeatingZone>("Garden Terrace");
  const [resDate, setResDate] = useState(getDefaultDate);
  const [resTime, setResTime] = useState("19:30");
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [occasion, setOccasion] = useState("");
  const [resNotes, setResNotes] = useState("");
  const [resStep, setResStep] = useState<1 | 2>(1);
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const handleHeroReserve = (e: React.FormEvent) => {
    e.preventDefault();
    flashToast(`Table for ${partySize} on ${resDate} at ${resTime} ready below`);
    document.getElementById("reserve")?.scrollIntoView({ behavior: "smooth" });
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

  const resStep1Ref = useRef<HTMLDivElement>(null);

  const validateResStep1 = (): boolean => {
    const container = resStep1Ref.current;
    if (!container) return true;
    const controls = Array.from(
      container.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")
    );
    for (const el of controls) {
      if (!el.checkValidity()) {
        el.reportValidity();
        el.focus();
        return false;
      }
    }
    return true;
  };

  const advanceResStep = () => {
    if (validateResStep1()) setResStep(2);
  };

  const handleReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resStep === 1) {
      advanceResStep();
      return;
    }
    if (!validateResStep1()) {
      setResStep(1);
      setTimeout(() => validateResStep1(), 0);
      return;
    }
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

  const heroDish = featuredDishes[0];
  const secondaryDishes = featuredDishes.slice(1, 3);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Transparent-to-Frosted Espresso Sticky Navigation */}
      <header
        className={[
          "fixed inset-x-0 top-0 z-40 transition-all duration-300",
          scrolled || mobileNavOpen
            ? "border-b border-[#F6F0E6]/12 bg-[#14110F]/94 backdrop-blur-md shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]"
            : "border-b border-[#F6F0E6]/10 bg-gradient-to-b from-[#14110F]/80 via-[#14110F]/35 to-transparent",
        ].join(" ")}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#" className="flex shrink-0 flex-col whitespace-nowrap">
            <span className="font-serif text-2xl font-medium tracking-tight text-[#F6F0E6] leading-none">
              Karura Table
            </span>
            <span className="mt-1 font-mono text-[13px] text-[#C9A16B] font-medium">
              Karen · Nairobi
            </span>
          </a>

          <nav className="hidden items-center gap-6 text-[14px] font-medium text-[#F6F0E6]/85 whitespace-nowrap lg:flex">
            <a href="#menu" className="hover:text-[#D4724E] transition-colors">Menu</a>
            <a href="#reserve" className="hover:text-[#D4724E] transition-colors">Dining rooms</a>
            <a href="#private-dining" className="hover:text-[#D4724E] transition-colors">Private dining</a>
            <button type="button" onClick={() => setConciergeOpen(true)} className="hover:text-[#D4724E] transition-colors cursor-pointer">Ask us</button>
          </nav>

          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label="Open takeaway bag"
              className="relative flex items-center gap-1.5 border border-[#F6F0E6]/22 bg-[#14110F]/55 px-2.5 sm:px-3 py-2 text-[13px] font-medium text-[#F6F0E6] backdrop-blur-xs hover:border-[#D4724E] transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#C9A16B]" />
              <span className="hidden sm:inline">Bag</span>
              <span className="font-mono text-[11px] text-[#E8C59B]">({bagCount})</span>
            </button>
            <a
              href="#reserve"
              className="hidden bg-[#D4724E] font-mono px-4 py-2 text-[13px] font-semibold text-[#14110F] hover:bg-[#E08460] transition-colors sm:inline-block"
            >
              Reserve
            </a>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center border border-[#F6F0E6]/25 text-[#F6F0E6] lg:hidden cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-[#F6F0E6]/12 bg-[#14110F] px-5 py-5 lg:hidden">
            <div className="flex flex-col gap-4 text-[15px] font-medium text-[#F6F0E6]/90">
              <a href="#menu" onClick={() => setMobileNavOpen(false)} className="hover:text-[#D4724E]">Menu</a>
              <a href="#reserve" onClick={() => setMobileNavOpen(false)} className="hover:text-[#D4724E]">Reserve a table</a>
              <a href="#private-dining" onClick={() => setMobileNavOpen(false)} className="hover:text-[#D4724E]">Private dining</a>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setConciergeOpen(true);
                }}
                className="text-left text-[#D4724E]"
              >
                Ask us a question
              </button>
            </div>
          </div>
        )}
      </header>

      {/* CHAPTER 00: FULL-BLEED CINEMATIC HERO */}
      <section className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#14110F] text-[#F6F0E6]">
        {/* Full-bleed background photograph with slow Ken Burns drift */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src="/images/hero-dining.webp"
            alt="Karura Table sunlit cedar wood dining room opening onto indigenous Karen garden"
            className="h-full w-full object-cover object-center animate-hero-kenburns"
          />
          {/* Rich editorial vignette & scrim */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E0B09]/76 via-[#0E0B09]/36 to-[#0E0B09]/95" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0E0B09]/82 via-[#0E0B09]/32 to-transparent" />
        </div>

        {/* Hero Main Editorial Copy */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-4 pt-28 pb-8 sm:px-6 sm:pt-32 lg:px-8 lg:pb-10">
          <div className="max-w-5xl animate-editorial">
            <p className="mb-4 font-mono text-[13.5px] font-medium text-[#E8B886]">
              Karen Road, Nairobi · Open daily 08:00 – 22:30
            </p>

            <h1 className="font-serif text-[clamp(3.2rem,7.2vw,6.6rem)] font-normal leading-[0.92] tracking-[-0.028em] text-[#FAF5EC] drop-shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
              Wood-fire cooking and Nyeri coffee in a Karen garden.
            </h1>
          </div>

          {/* Integrated Bottom Hero Booking Strip */}
          <form
            onSubmit={handleHeroReserve}
            className="mt-6 animate-editorial-delay-2 border border-[#F6F0E6]/18 bg-[#14110F]/84 p-3 backdrop-blur-md shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] sm:p-3.5"
          >
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-center">
              <label className="flex flex-col border-b border-[#F6F0E6]/14 pb-1.5 lg:border-b-0 lg:border-r lg:pr-3 lg:pb-0">
                <span className="flex items-center gap-1.5 font-mono text-[13px] text-[#C9A16B] font-medium">
                  <Users className="h-3 w-3" /> Guests
                </span>
                <select
                  aria-label="Hero party size"
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                  className="mt-1 bg-transparent text-xs font-medium text-[#F6F0E6] focus:outline-none sm:text-sm cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12, 14].map((n) => (
                    <option key={n} value={n} className="bg-[#14110F] text-[#F6F0E6]">
                      {n} {n === 1 ? "Guest" : "Guests"}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col border-b border-[#F6F0E6]/14 pb-1.5 lg:border-b-0 lg:border-r lg:pr-3 lg:pb-0">
                <span className="flex items-center gap-1.5 font-mono text-[13px] text-[#C9A16B] font-medium">
                  <Calendar className="h-3 w-3" /> Date
                </span>
                <input
                  type="date"
                  aria-label="Hero reservation date"
                  value={resDate}
                  onChange={(e) => setResDate(e.target.value)}
                  className="mt-1 bg-transparent font-mono text-xs text-[#F6F0E6] focus:outline-none sm:text-sm [color-scheme:dark]"
                />
              </label>

              <label className="col-span-2 flex flex-col border-b border-[#F6F0E6]/14 pb-1.5 sm:col-span-1 lg:border-b-0 lg:border-r lg:pr-3 lg:pb-0">
                <span className="flex items-center gap-1.5 font-mono text-[13px] text-[#C9A16B] font-medium">
                  <Clock className="h-3 w-3" /> Time
                </span>
                <select
                  aria-label="Hero service time"
                  value={resTime}
                  onChange={(e) => setResTime(e.target.value)}
                  className="mt-1 bg-transparent font-mono text-xs text-[#F6F0E6] focus:outline-none sm:text-sm cursor-pointer"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot} className="bg-[#14110F] text-[#F6F0E6]">
                      {slot} · {Number(slot.split(":")[0]) < 15 ? "Lunch" : "Dinner"}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                className="col-span-2 flex items-center justify-center gap-2 bg-[#D4724E] px-6 py-3 text-[13px] font-semibold text-[#14110F] hover:bg-[#E08460] transition-colors cursor-pointer sm:col-span-3 lg:col-span-1"
              >
                Book a table <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      </section>

      
      {/* TYPOGRAPHY-LED DINING MOOD SELECTOR */}
      <section className="border-y border-[#F6F0E6]/10 bg-[#0F0C0A] py-20 text-[#FAF5EC] sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="mb-6 font-mono text-[13px] text-[#E8B886]">How would you like to dine?</p>
          {(() => {
            const moods = [
              {
                word: "HEARTH",
                zone: "Main Dining Room" as const,
                caption: "Front-row seats beside the open acacia-wood grill. Watch Rift Valley cuts and Lamu seafood finish over live embers.",
                meta: "Lunch & Dinner · 12 seats",
              },
              {
                word: "GARDEN",
                zone: "Garden Terrace" as const,
                caption: "Sunlit cedar tables beneath indigenous Karen canopies. Ideal for long lunches, Nyeri pour-overs, and slow weekends.",
                meta: "All-day service · 08:00 – 21:30",
              },
              {
                word: "CELLAR",
                zone: "Private Chef's Table" as const,
                caption: "A candlelit private room for 8 to 16 guests with a bespoke tasting menu and paired Old & New World bottles.",
                meta: "Private dining · By reservation",
              },
            ];
            const activeMood = moods[activeMoodIdx] ?? moods[0];
            return (
              <div className="grid items-end gap-10 lg:grid-cols-12">
                <div className="flex flex-col items-start gap-1 lg:col-span-7" role="tablist" aria-label="Dining atmosphere">
                  {moods.map((m, idx) => {
                    const isSel = idx === activeMoodIdx;
                    return (
                      <button
                        key={m.word}
                        type="button"
                        role="tab"
                        aria-selected={isSel}
                        onClick={() => setActiveMoodIdx(idx)}
                        className={
                          "cursor-pointer text-left font-serif text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.94] tracking-[-0.03em] transition-colors duration-200 " +
                          (isSel ? "text-[#D96B43]" : "text-[#FAF5EC]/20 hover:text-[#FAF5EC]/60")
                        }
                      >
                        {m.word}
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-[#F6F0E6]/15 pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-10 lg:pt-0">
                  <p className="text-[19px] leading-relaxed text-[#FAF5EC]/90">{activeMood.caption}</p>
                  <p className="mt-4 font-mono text-[13px] text-[#E8B886]">{activeMood.meta}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedZone(activeMood.zone);
                      document.getElementById("reserve")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="mt-7 inline-flex cursor-pointer items-center gap-2 bg-[#D96B43] px-7 py-3.5 text-[14px] font-semibold text-[#0F0C0A] transition-colors hover:bg-[#E87B52]"
                  >
                    Reserve {activeMood.word.toLowerCase()} seating
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* CHAPTER 01: DARK WOOD-FIRE & SIGNATURE DISHES EDITORIAL SPREAD */}
      <section
        id="hearth"
        className="relative bg-[#14110F] text-[#F6F0E6] ember-glow-bg py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="flex flex-col justify-between gap-6 border-b border-[#F6F0E6]/12 pb-10 lg:flex-row lg:items-end">
              <div>
                <h2 className="font-serif text-4xl font-normal leading-[1.02] tracking-tight text-[#F6F0E6] sm:text-6xl">
                  Cooked over live embers.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#F6F0E6]/70">
                Every service begins at dawn: Rift Valley cuts slow-braised over seasoned acacia,
                day-boat seafood from Lamu, and single-origin Nyeri AA roasted in small batches in Karen.
              </p>
            </div>
          </EditorialReveal>

          {/* Asymmetric Editorial Magazine Grid */}
          <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-stretch">
            {/* Dominant Feature Dish 01 */}
            {heroDish && (
              <EditorialReveal className="lg:col-span-7 flex">
                <article className="group relative flex w-full flex-col justify-between border border-[#F6F0E6]/12 bg-[#1B1714] overflow-hidden">
                  <div className="relative aspect-[4/3] sm:aspect-[16/11] overflow-hidden bg-[#0E0C0A]">
                    <img
                      src={heroDish.image}
                      alt={heroDish.name}
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14110F]/85 via-[#14110F]/15 to-transparent" />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#14110F]/72 via-[#14110F]/25 to-transparent" />
                    

                    {/* Quick Add Overlay */}
                    <div className="absolute right-5 bottom-5">
                      {getItemQty(heroDish.id) === 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            addToBag(heroDish);
                            flashToast(`Added ${heroDish.name} to bag`);
                          }}
                          className="inline-flex items-center gap-2 bg-[#D4724E] px-4 py-2.5 text-[13px] font-semibold text-[#14110F] shadow-lg hover:bg-[#E08460] transition-colors cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add to Bag
                        </button>
                      ) : (
                        <div className="inline-flex items-center border border-[#F6F0E6]/25 bg-[#14110F]/90 backdrop-blur-xs">
                          <button
                            type="button"
                            onClick={() => updateBagQty(heroDish.id, -1)}
                            aria-label={`Decrease quantity of ${heroDish.name}`}
                            className="px-3 py-2 text-[#F6F0E6] hover:text-[#D4724E] cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 font-mono text-xs text-[#E8C59B]">
                            {getItemQty(heroDish.id)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateBagQty(heroDish.id, 1)}
                            aria-label={`Increase quantity of ${heroDish.name}`}
                            className="px-3 py-2 text-[#F6F0E6] hover:text-[#D4724E] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                    <div>
                      <div className="flex flex-wrap items-baseline justify-between gap-3">
                        <h3 className="font-serif text-3xl font-normal text-[#F6F0E6] sm:text-4xl">
                          {heroDish.name}
                        </h3>
                        <span className="font-mono text-base font-medium text-[#E8C59B]">
                          {formatKsh(heroDish.priceKsh)}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-[#F6F0E6]/74 sm:text-[15px]">
                        {heroDish.description}
                      </p>
                    </div>
                    {heroDish.pairing && (
                      <p className="mt-5 border-t border-[#F6F0E6]/10 pt-4 font-serif text-base text-[#C9A16B]">
                        {heroDish.pairing}
                      </p>
                    )}
                  </div>
                </article>
              </EditorialReveal>
            )}

            {/* Right Asymmetric Duo: Dishes 02 & 03 */}
            <div className="flex flex-col gap-8 lg:col-span-5">
              {secondaryDishes.map((dish, idx) => {
                const qty = getItemQty(dish.id);
                return (
                  <EditorialReveal key={dish.id} delayMs={(idx + 1) * 110} className="flex-1 flex">
                    <article className="group relative flex w-full flex-col justify-between border border-[#F6F0E6]/12 bg-[#1B1714] overflow-hidden">
                      <div className="relative aspect-[16/9] overflow-hidden bg-[#0E0C0A]">
                        <img
                          src={dish.image}
                          alt={dish.name}
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#14110F]/80 via-transparent to-transparent" />
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#14110F]/72 via-[#14110F]/25 to-transparent" />

                        <div className="absolute right-3.5 bottom-3.5">
                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                addToBag(dish);
                                flashToast(`Added ${dish.name} to bag`);
                              }}
                              className="inline-flex items-center gap-1.5 bg-[#F6F0E6] px-3.5 py-2 text-[13px] font-semibold text-[#14110F] hover:bg-[#D4724E] transition-colors cursor-pointer"
                            >
                              <Plus className="h-3 w-3" /> Add
                            </button>
                          ) : (
                            <div className="inline-flex items-center border border-[#F6F0E6]/25 bg-[#14110F]/90">
                              <button
                                type="button"
                                onClick={() => updateBagQty(dish.id, -1)}
                                aria-label={`Decrease quantity of ${dish.name}`}
                                className="px-2.5 py-1.5 text-[#F6F0E6] hover:text-[#D4724E] cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="px-2 font-mono text-xs text-[#E8C59B]">{qty}</span>
                              <button
                                type="button"
                                onClick={() => updateBagQty(dish.id, 1)}
                                aria-label={`Increase quantity of ${dish.name}`}
                                className="px-2.5 py-1.5 text-[#F6F0E6] hover:text-[#D4724E] cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="p-5 sm:p-6">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="font-serif text-2xl font-normal text-[#F6F0E6]">
                            {dish.name}
                          </h3>
                          <span className="shrink-0 font-mono text-sm text-[#E8C59B]">
                            {formatKsh(dish.priceKsh)}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#F6F0E6]/70 sm:text-sm">
                          {dish.description}
                        </p>
                      </div>
                    </article>
                  </EditorialReveal>
                );
              })}
            </div>
          </div>

          {/* Provenance Architectural Pillars */}
          <div className="mt-14 grid gap-6 border-t border-[#F6F0E6]/12 pt-10 sm:grid-cols-3">
            <div className="flex items-start gap-4">
              <Flame className="mt-0.5 h-5 w-5 shrink-0 text-[#D4724E]" />
              <div>
                <p className="font-serif text-xl text-[#F6F0E6]">Live Acacia Hearth</p>
                <p className="mt-1 text-xs leading-relaxed text-[#F6F0E6]/65">
                  Seasoned Kenyan acacia hardwood coals fired daily for slow-smoked cuts and charred garden vegetables.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Utensils className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A16B]" />
              <div>
                <p className="font-serif text-xl text-[#F6F0E6]">Karen &amp; Coast Provenance</p>
                <p className="mt-1 text-xs leading-relaxed text-[#F6F0E6]/65">
                  Heirloom greens from Karen growers, Rift Valley highland lamb, and line-caught seafood from Lamu.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <Coffee className="mt-0.5 h-5 w-5 shrink-0 text-[#D4724E]" />
              <div>
                <p className="font-serif text-xl text-[#F6F0E6]">Single-Origin Nyeri AA</p>
                <p className="mt-1 text-xs leading-relaxed text-[#F6F0E6]/65">
                  High-altitude washed Kenyan lots roasted weekly and brewed to order for morning bakery and dessert service.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 02: THE PRINTED-MENU EDITORIAL SPREAD (WARM LINEN) */}
      <section id="menu" className="bg-[#FAF7F2] py-20 text-[#1C1917] sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="flex flex-col justify-between gap-6 border-b border-[#1C1917]/15 pb-8 lg:flex-row lg:items-end">
              <div>
                <h2 className="font-serif text-4xl font-normal leading-[1.04] tracking-tight text-[#1C1917] sm:text-6xl">
                  Our menu and coffee bar
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConciergeOpen(true)}
                  className="inline-flex items-center gap-2 border border-[#1C1917]/20 bg-[#F1EAE0] px-4 py-2.5 text-[13px] font-medium text-[#1C1917] hover:border-[#A34828] hover:text-[#A34828] transition-colors cursor-pointer"
                >
                  Ask about pairings
                </button>
                <button
                  type="button"
                  onClick={() => setBagOpen(true)}
                  className="inline-flex items-center gap-2 bg-[#1C1917] px-4 py-2.5 text-[13px] font-medium text-[#FAF7F2] hover:bg-[#A34828] transition-colors cursor-pointer"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-[#E8C59B]" />
                  Bag ({bagCount}) · {formatKsh(bagSubtotal)}
                </button>
              </div>
            </div>
          </EditorialReveal>

          {/* Editorial Category Tabs & Dietary Filter */}
          <div className="mt-7 flex flex-col justify-between gap-4 border-b border-hairline pb-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-1 sm:gap-2">
              {MENU_CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={[
                      "relative px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-[#1C1917] text-[#FAF7F2]"
                        : "text-[#57534E] hover:bg-[#F1EAE0] hover:text-[#1C1917]",
                    ].join(" ")}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-[13px] text-[#78716C] font-medium">
                Filter:
              </span>
              {(["All", "Signature", "GF", "V"] as const).map((tag) => {
                const active = dietaryFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setDietaryFilter(tag)}
                    className={[
                      "border px-2.5 py-1 font-mono text-[13px] transition-colors cursor-pointer font-medium",
                      active
                        ? "border-[#A34828] bg-[#A34828] text-[#FAF7F2]"
                        : "border-hairline bg-[#FAF7F2] text-[#57534E] hover:border-[#1C1917]",
                    ].join(" ")}
                  >
                    {tag === "All" ? "All" : tag === "GF" ? "Gluten-Free" : tag === "V" ? "Vegetarian" : "Chef's Pick"}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bespoke 2-Column Printed Menu Ledger */}
          <div className="mt-8 grid gap-x-10 gap-y-5 md:grid-cols-2">
            {filteredMenu.map((item) => {
              const qty = getItemQty(item.id);
              const isSig = item.tags.includes("Signature");
              return (
                <div
                  key={item.id}
                  className={[
                    "group relative flex flex-col justify-between border-b border-[#1C1917]/12 bg-[#FAF7F2] py-5 transition-all duration-200 hover:bg-[#F4EDE3]/65 sm:px-4",
                    isSig ? "bg-[#F6F0E6]/70 px-4" : "px-2",
                  ].join(" ")}
                >
                  <div>
                    <div className="flex items-baseline gap-3">
                      <h3 className="font-serif text-2xl font-medium text-[#1C1917] leading-snug">
                        {item.name}
                      </h3>
                      <span className="hidden flex-1 border-b border-dotted border-[#1C1917]/25 sm:block" />
                      <span className="ml-auto shrink-0 font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                        {formatKsh(item.priceKsh)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                      {item.description}
                    </p>

                    {item.pairing && (
                      <p className="mt-2 font-serif text-sm text-[#86381D]">
                        {item.pairing}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[13px] text-[#78716C] font-medium">
                        {item.category}
                      </span>
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className={[
                            "px-1.5 py-0.5 font-mono text-[13px] font-medium ",
                            t === "Signature"
                              ? "bg-[#A34828]/12 text-[#A34828]"
                              : "bg-[#1C1917]/6 text-[#57534E]",
                          ].join(" ")}
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          addToBag(item);
                          flashToast(`Added ${item.name} to bag`);
                        }}
                        className="inline-flex items-center gap-1.5 border border-[#1C1917]/25 bg-[#FAF7F2] px-3 py-1.5 text-[13px] font-medium text-[#1C1917] hover:border-[#A34828] hover:bg-[#A34828] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    ) : (
                      <div className="inline-flex items-center border border-[#1C1917] bg-[#1C1917] text-[#FAF7F2]">
                        <button
                          type="button"
                          onClick={() => updateBagQty(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="px-2.5 py-1.5 hover:text-[#E8C59B] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2 font-mono text-xs">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateBagQty(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="px-2.5 py-1.5 hover:text-[#E8C59B] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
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

      {/* CHAPTER 03: 3D ARCHITECTURAL DINING ROOM & RESERVATIONS EXHIBITION (DEEP BOTANICAL CHARCOAL) */}
      <section
        id="reserve"
        className="relative bg-[#161B17] py-20 text-[#F6F0E6] sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="flex flex-col justify-between gap-6 border-b border-[#F6F0E6]/12 pb-10 lg:flex-row lg:items-end">
              <div>
                <h2 className="font-serif text-4xl font-normal leading-[1.02] tracking-tight text-[#F6F0E6] sm:text-6xl">
                  Choose your room and book a table.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#F6F0E6]/72">
                Pick the sunlit cedar terrace, the open acacia hearth, or the candlelit chef&apos;s cellar, and we&apos;ll add it to your booking.
              </p>
            </div>
          </EditorialReveal>

          <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Large 3D Architectural Exhibition Stage */}
            <div className="lg:col-span-7">
              <DiningRoom3D selectedZone={selectedZone} onSelectZone={setSelectedZone} />
            </div>

            {/* Elevated Warm Parchment Reservation Desk Card */}
            <div className="lg:col-span-5">
              <div className="border-t-4 border-t-[#D4724E] bg-[#FAF7F2] p-6 text-[#1C1917] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.75)] sm:p-8">
                {resReceipt ? (
                  <div className="space-y-5">
                    <div className="inline-flex items-center gap-2 bg-[#3F523B]/12 px-3 py-1.5 text-[#3F523B]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="font-mono text-[12.5px] font-semibold">
                        Table Confirmed
                      </span>
                    </div>
                    <h3 className="font-serif text-3xl text-[#1C1917]">
                      Your table is held. We look forward to welcoming you.
                    </h3>
                    <div className="border border-hairline bg-[#F1EAE0]/70 p-4 font-mono text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[#57534E]">Reference</span>
                        <strong className="text-[#A34828]">{resReceipt.code}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#57534E]">Room</span>
                        <span>{resReceipt.zone}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#57534E]">Date &amp; Time</span>
                        <span>
                          {resReceipt.date} · {resReceipt.timeSlot}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#57534E]">Party</span>
                        <span>{resReceipt.partySize} Guests</span>
                      </div>
                    </div>

                    <div className="border border-hairline bg-[#FAF7F2] p-3.5 text-xs leading-relaxed text-[#57534E]">
                      <p className="font-semibold text-[#1C1917]">What happens next</p>
                      <p className="mt-1">Your table is logged under reference <strong className="text-[#1C1917]">{resReceipt.code}</strong>. Save the calendar invite below, or message our WhatsApp Desk if your party size or dietary notes change.</p>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => downloadIcsFile(resReceipt)}
                        className="flex-1 border border-[#1C1917] bg-[#FAF7F2] px-4 py-2.5 text-[13px] font-medium text-[#1C1917] transition-all hover:bg-[#F1EAE0] active:scale-[0.98] cursor-pointer"
                      >
                        Add to Calendar (.ics)
                      </button>
                      <a
                        href={`https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(resReceipt.whatsappText)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 bg-[#1C1917] px-4 py-2.5 text-[13px] font-medium text-[#FAF7F2] transition-all hover:bg-[#A34828] active:scale-[0.98]"
                      >
                        WhatsApp Desk <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={() => { setResReceipt(null); setResStep(1); }}
                      className="text-xs underline underline-offset-4 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      Make another reservation
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleReservationSubmit}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && resStep === 1 && (e.target as HTMLElement).tagName !== "TEXTAREA" && (e.target as HTMLElement).tagName !== "BUTTON") {
                        e.preventDefault();
                        advanceResStep();
                      }
                    }}
                    onInvalidCapture={(e) => {
                      if (resStep === 2 && resStep1Ref.current?.contains(e.target as Node)) {
                        e.preventDefault();
                        const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
                        setResStep(1);
                        setTimeout(() => { target.reportValidity(); target.focus(); }, 0);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div className="flex items-baseline justify-between border-b border-hairline pb-4">
                      <div>
                        <p className="font-mono text-[13px] text-[#A34828] font-medium">
                          Instant Table Desk
                        </p>
                        <h3 className="mt-1 font-serif text-2xl text-[#1C1917]">
                          {selectedZone}
                        </h3>
                      </div>
                      <span className="font-mono text-[12px] text-[#57534E] font-medium">
                        Step {resStep} of 2
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-[#E7DFD3]" role="progressbar" aria-valuenow={resStep} aria-valuemin={1} aria-valuemax={2} aria-valuetext={`Step ${resStep} of 2`}>
                      <div className="h-full bg-[#A34828] transition-all duration-300" style={{ width: resStep === 1 ? "35%" : "80%" }} />
                    </div>

                    {resError && (
                      <div className="border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                        {resError}
                      </div>
                    )}

                    <div ref={resStep1Ref} className={resStep === 1 ? "space-y-4" : "hidden"}>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="flex items-center gap-1 font-mono text-[13px] text-[#57534E] font-medium">
                          <Calendar className="h-3 w-3 text-[#A34828]" /> Date *
                        </span>
                        <input
                          type="date"
                          required
                          value={resDate}
                          onChange={(e) => setResDate(e.target.value)}
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="flex items-center gap-1 font-mono text-[13px] text-[#57534E] font-medium">
                          <Clock className="h-3 w-3 text-[#A34828]" /> Time *
                        </span>
                        <select
                          value={resTime}
                          onChange={(e) => setResTime(e.target.value)}
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="flex items-center gap-1 font-mono text-[13px] text-[#57534E] font-medium">
                          <Users className="h-3 w-3 text-[#A34828]" /> Guests *
                        </span>
                        <select
                          value={partySize}
                          onChange={(e) => setPartySize(Number(e.target.value))}
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14].map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? "Guest" : "Guests"}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="font-mono text-[13px] text-[#57534E] font-medium">
                          Occasion
                        </span>
                        <input
                          type="text"
                          value={occasion}
                          onChange={(e) => setOccasion(e.target.value)}
                          placeholder="Birthday, Lunch…"
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={advanceResStep}
                      data-step-next
                      className="mt-2 min-h-[48px] w-full bg-[#1C1917] py-3.5 text-[14px] font-semibold text-[#FAF7F2] hover:bg-[#A34828] active:scale-[0.98] transition-all cursor-pointer"
                    >
                      Continue to guest details →
                    </button>
                    </div>
                    <div className={resStep === 2 ? "space-y-4" : "hidden"}>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="font-mono text-[13px] text-[#57534E] font-medium">
                          Full Name *
                        </span>
                        <input
                          type="text"
                          required
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Your name"
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="font-mono text-[13px] text-[#57534E] font-medium">
                          Phone / WhatsApp *
                        </span>
                        <input
                          type="tel"
                          required
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="+254 7XX XXX XXX"
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="font-mono text-[13px] text-[#57534E] font-medium">
                          Email (Optional)
                        </span>
                        <input
                          type="email"
                          value={guestEmail}
                          onChange={(e) => setGuestEmail(e.target.value)}
                          placeholder="you@domain.co.ke"
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="font-mono text-[13px] text-[#57534E] font-medium">
                          Dietary / Notes
                        </span>
                        <input
                          type="text"
                          value={resNotes}
                          onChange={(e) => setResNotes(e.target.value)}
                          placeholder="Allergies, high chair…"
                          className="mt-1.5 w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="mt-2 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setResStep(1)}
                        className="min-h-[48px] border border-hairline px-4 text-[13.5px] font-medium text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
                      >
                        ← Back
                      </button>
                      <button
                        type="submit"
                        disabled={resSubmitting}
                        className="min-h-[48px] flex-1 bg-[#1C1917] py-3.5 text-[14px] font-semibold text-[#FAF7F2] hover:bg-[#A34828] disabled:opacity-50 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        {resSubmitting
                          ? "Confirming Table…"
                          : `Confirm ${selectedZone} Table`}
                      </button>
                    </div>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 04: FULL-BLEED PRIVATE DINING ATMOSPHERIC SPREAD */}
      <section
        id="private-dining"
        className="relative overflow-hidden bg-[#14110F] py-24 text-[#F6F0E6] sm:py-32"
      >
        {/* Full-bleed candlelit private dining photograph */}
        <div className="pointer-events-none absolute inset-0">
          <img
            src="/images/private-dining.webp"
            alt="Candlelit Private Chef's Table at Karura Table in Karen"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#14110F]/92 via-[#14110F]/72 to-[#14110F]/84" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            {/* Editorial Copy & Packages */}
            <EditorialReveal className="lg:col-span-6">
              <h2 className="font-serif text-4xl font-normal leading-[1.03] text-[#F6F0E6] sm:text-6xl">
                Private dining and the chef&apos;s table.
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#F6F0E6]/78 sm:text-base">
                Host executive dinners, intimate milestone celebrations, or full garden buyouts
                with bespoke multi-course wood-fire tasting menus and dedicated sommelier service.
              </p>

              <div className="mt-8 space-y-3">
                {PRIVATE_PACKAGES.map((pkg) => {
                  const selected = privPackage === pkg.name;
                  return (
                    <button
                      key={pkg.name}
                      type="button"
                      onClick={() => setPrivPackage(pkg.name)}
                      className={[
                        "w-full border p-4 text-left backdrop-blur-xs transition-all cursor-pointer",
                        selected
                          ? "border-[#D4724E] bg-[#14110F]/80"
                          : "border-[#F6F0E6]/16 bg-[#14110F]/55 hover:border-[#F6F0E6]/35",
                      ].join(" ")}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-serif text-xl text-[#F6F0E6]">{pkg.name}</span>
                        <span className="font-mono text-xs text-[#E8C59B]">{pkg.priceLabel}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#F6F0E6]/68">
                        {pkg.guests} · {pkg.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </EditorialReveal>

            {/* Frosted Dark-Plaster Inquiry Card */}
            <EditorialReveal delayMs={120} className="lg:col-span-6">
              <div className="border border-[#F6F0E6]/18 bg-[#14110F]/82 p-6 backdrop-blur-md shadow-[0_32px_80px_-24px_rgba(0,0,0,0.85)] sm:p-8">
                {privReceipt ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[#E8C59B]">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="font-mono text-[13px] font-medium ">
                        Enquiry Logged · {privReceipt.code}
                      </span>
                    </div>
                    <h3 className="font-serif text-3xl text-[#F6F0E6]">
                      Our events team will respond within 2 hours.
                    </h3>
                    <div className="flex flex-wrap gap-3 pt-2">
                      <a
                        href={`https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(privReceipt.whatsappText)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 bg-[#D4724E] px-5 py-3 text-[13px] font-semibold text-[#14110F] hover:bg-[#E08460]"
                      >
                        Message Events Desk <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setPrivReceipt(null)}
                        className="border border-[#F6F0E6]/25 px-4 py-3 text-[13px] text-[#F6F0E6] hover:border-[#E8C59B] cursor-pointer font-medium"
                      >
                        New Enquiry
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handlePrivateSubmit} className="space-y-4">
                    <div className="border-b border-[#F6F0E6]/14 pb-4">
                      <p className="font-mono text-[13px] text-[#D4724E] font-medium">
                        Private Events Desk
                      </p>
                      <h3 className="mt-1 font-serif text-2xl text-[#F6F0E6]">
                        Request a Private Dining Proposal
                      </h3>
                    </div>

                    {privError && (
                      <div className="border border-red-400/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
                        {privError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="font-mono text-[13px] text-[#C9A16B] font-medium">
                          Host Name *
                        </span>
                        <input
                          type="text"
                          required
                          value={privName}
                          onChange={(e) => setPrivName(e.target.value)}
                          placeholder="Your name or company"
                          className="mt-1.5 w-full border border-[#F6F0E6]/18 bg-[#1C1815]/90 px-3 py-2.5 text-sm text-[#F6F0E6] placeholder:text-[#F6F0E6]/35 focus:border-[#D4724E] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="font-mono text-[13px] text-[#C9A16B] font-medium">
                          Phone / WhatsApp *
                        </span>
                        <input
                          type="tel"
                          required
                          value={privPhone}
                          onChange={(e) => setPrivPhone(e.target.value)}
                          placeholder="+254 7XX XXX XXX"
                          className="mt-1.5 w-full border border-[#F6F0E6]/18 bg-[#1C1815]/90 px-3 py-2.5 text-sm text-[#F6F0E6] placeholder:text-[#F6F0E6]/35 focus:border-[#D4724E] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="font-mono text-[13px] text-[#C9A16B] font-medium">
                          Preferred Date *
                        </span>
                        <input
                          type="date"
                          required
                          value={privDate}
                          onChange={(e) => setPrivDate(e.target.value)}
                          className="mt-1.5 w-full border border-[#F6F0E6]/18 bg-[#1C1815]/90 px-3 py-2.5 text-sm text-[#F6F0E6] [color-scheme:dark] focus:border-[#D4724E] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="font-mono text-[13px] text-[#C9A16B] font-medium">
                          Guest Count *
                        </span>
                        <input
                          type="number"
                          min={6}
                          max={60}
                          required
                          value={privGuests}
                          onChange={(e) => setPrivGuests(Number(e.target.value))}
                          className="mt-1.5 w-full border border-[#F6F0E6]/18 bg-[#1C1815]/90 px-3 py-2.5 text-sm text-[#F6F0E6] focus:border-[#D4724E] focus:outline-none"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="font-mono text-[13px] text-[#C9A16B] font-medium">
                        Email (Optional)
                      </span>
                      <input
                        type="email"
                        value={privEmail}
                        onChange={(e) => setPrivEmail(e.target.value)}
                        placeholder="events@company.co.ke"
                        className="mt-1.5 w-full border border-[#F6F0E6]/18 bg-[#1C1815]/90 px-3 py-2.5 text-sm text-[#F6F0E6] placeholder:text-[#F6F0E6]/35 focus:border-[#D4724E] focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="font-mono text-[13px] text-[#C9A16B] font-medium">
                        Menu Preferences / Event Notes
                      </span>
                      <textarea
                        rows={2}
                        value={privNotes}
                        onChange={(e) => setPrivNotes(e.target.value)}
                        placeholder="Wine pairing, dietary requests, floral setup…"
                        className="mt-1.5 w-full border border-[#F6F0E6]/18 bg-[#1C1815]/90 px-3 py-2 text-sm text-[#F6F0E6] placeholder:text-[#F6F0E6]/35 focus:border-[#D4724E] focus:outline-none"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={privSubmitting}
                      className="w-full bg-[#D4724E] py-3.5 text-[13px] font-semibold text-[#14110F] hover:bg-[#E08460] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {privSubmitting ? "Sending Proposal Request…" : "Send Private Dining Enquiry"}
                    </button>
                  </form>
                )}
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* ARCHITECTURAL EDITORIAL FOOTER */}
      <footer className="border-t border-[#F6F0E6]/12 bg-[#0F0D0B] text-[#F6F0E6]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-serif text-4xl font-normal tracking-tight text-[#F6F0E6]">
                Karura Table
              </p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#F6F0E6]/65">
                {BRAND.tagline}. Open daily for Nyeri AA pour-overs, garden lunches, and live acacia
                wood-fire dinner service in Karen, Nairobi.
              </p>
              <p className="mt-4 flex items-center gap-2 font-mono text-xs text-[#C9A16B]">
                <MapPin className="h-3.5 w-3.5 text-[#D4724E]" />
                {BRAND.address}
              </p>
            </div>

            <div className="md:col-span-3">
              <p className="font-mono text-[13px] text-[#D4724E] font-medium">
                Opening hours
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[#F6F0E6]/75">
                {BRAND.hours.map((h) => (
                  <li key={h.service} className="flex justify-between border-b border-[#F6F0E6]/8 pb-2">
                    <span>{h.service}</span>
                    <span className="font-mono text-xs text-[#C9A16B]">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4">
              <p className="font-mono text-[13px] text-[#D4724E] font-medium">
                Explore
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-[13px] text-[#F6F0E6]/75 font-medium">
                <a href="#hearth" className="hover:text-[#D4724E] transition-colors">
                  The Hearth
                </a>
                <a href="#menu" className="hover:text-[#D4724E] transition-colors">
                  Menu
                </a>
                <a href="#reserve" className="hover:text-[#D4724E] transition-colors">
                  Dining rooms
                </a>
                <a href="#private-dining" className="hover:text-[#D4724E] transition-colors">
                  Private Dining
                </a>
                <Link href="/table/4" className="hover:text-[#D4724E] transition-colors">
                  Table QR Menu
                </Link>
                <Link href="/kitchen" className="hover:text-[#D4724E] transition-colors">
                  Kitchen Board
                </Link>
                <Link href="/admin" className="hover:text-[#D4724E] transition-colors">
                  Staff login
                </Link>
                <button
                  type="button"
                  onClick={() => setConciergeOpen(true)}
                  className="text-left text-[#E8C59B] hover:text-[#D4724E] transition-colors cursor-pointer"
                >
                  Ask us
                </button>
              </div>
              <p className="mt-6 font-mono text-xs text-[#F6F0E6]/50">
                {BRAND.whatsappDisplay} · {BRAND.email}
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#F6F0E6]/10 pt-6 font-mono text-[11px] text-[#F6F0E6]/45 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Karura Table, Karen, Nairobi.</span>
            <span>
              Crafted by{" "}
              <a
                href="https://origin-technologies.vercel.app"
                target="_blank"
                rel="noreferrer"
                className="text-[#C9A16B] hover:text-[#D4724E] transition-colors"
              >
                Origin Technologies
              </a>
            </span>
          </div>
        </div>
      </footer>

      {/* Sticky Bottom Takeaway Bag Bar (only shown when items are in bag) */}
      {bagCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#F6F0E6]/15 bg-[#14110F]/96 px-4 py-3 text-[#FAF7F2] backdrop-blur-md shadow-2xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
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
              className="bg-[#D4724E] px-4 py-2 text-[13px] font-semibold text-[#14110F] hover:bg-[#E08460] transition-colors cursor-pointer"
            >
              Checkout
            </button>
          </div>
        </div>
      )}

      {/* Subtle Action Toast */}
      {toastMsg && (
        <div
          className={
            "fixed left-1/2 -translate-x-1/2 z-50 border border-[#F6F0E6]/20 bg-[#14110F] px-4 py-2.5 font-mono text-xs text-[#F6F0E6] shadow-2xl " +
            (bagCount > 0 ? "bottom-18" : "bottom-5")
          }
        >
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

      <MobileStickyCta hidden={bagOpen || conciergeOpen || mobileNavOpen} />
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
