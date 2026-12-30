"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Droplets,
  Flame,
  Minus,
  Plus,
  Receipt,
  Search,
  Send,
  ShoppingBag,
  Smartphone,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { BRAND, MENU_CATEGORIES, MENU_ITEMS, type MenuCategory, type MenuItem } from "@/data/menu";
import {
  formatKsh,
  minutesSince,
  type KitchenStatus,
  type ServiceCallRecord,
  type TableOrderRecord,
} from "@/lib/kitchen";

const CATEGORY_FALLBACK_IMAGE: Record<Exclude<MenuCategory, "All">, string> = {
  "Wood-Fire Mains": "/images/dish-woodfire.webp",
  "Coastal & Starters": "/images/dish-coastal.webp",
  "Coffee & Bakery": "/images/dish-coffee.webp",
  "Drinks & Pairings": "/images/hero-dining.webp",
};

function dishImage(item: MenuItem): string {
  return item.image || CATEGORY_FALLBACK_IMAGE[item.category];
}

const STATUS_META: Record<KitchenStatus, { label: string; step: number; badgeClass: string }> = {
  new: {
    label: "Sent to Kitchen",
    step: 1,
    badgeClass: "bg-[#F58220]/20 text-[#FFB36B] border-[#F58220]/35",
  },
  cooking: {
    label: "Cooking Now",
    step: 2,
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-400/35",
  },
  ready: {
    label: "Ready — On Its Way",
    step: 3,
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/35",
  },
  served: {
    label: "Served",
    step: 4,
    badgeClass: "bg-white/10 text-white/70 border-white/15",
  },
  cancelled: {
    label: "Cancelled",
    step: 0,
    badgeClass: "bg-red-500/15 text-red-300 border-red-400/30",
  },
};

const PREP_LEVELS = ["Standard", "Extra Char", "Mild"] as const;

export function TableQrMenu({ tableNumber }: { tableNumber: number }) {
  const [activeTab, setActiveTab] = useState<"menu" | "tab">("menu");
  const [category, setCategory] = useState<MenuCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [detailPrep, setDetailPrep] = useState<(typeof PREP_LEVELS)[number]>("Standard");
  const [detailNoOnions, setDetailNoOnions] = useState(false);
  const [detailServeFirst, setDetailServeFirst] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [kitchenNotes, setKitchenNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orders, setOrders] = useState<TableOrderRecord[]>([]);
  const [openCalls, setOpenCalls] = useState<ServiceCallRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [splitCount, setSplitCount] = useState(1);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [requestingBill, setRequestingBill] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const fetchTableState = useCallback(async () => {
    try {
      const [ordersRes, callsRes] = await Promise.all([
        fetch("/api/kitchen/orders?table=" + tableNumber, { cache: "no-store" }),
        fetch("/api/kitchen/calls?table=" + tableNumber, { cache: "no-store" }),
      ]);
      if (ordersRes.ok) {
        const json = await ordersRes.json();
        setOrders(Array.isArray(json.orders) ? json.orders : []);
      }
      if (callsRes.ok) {
        const json = await callsRes.json();
        setOpenCalls(Array.isArray(json.calls) ? json.calls : []);
      }
    } catch {
      // keep existing state on transient poll error
    }
  }, [tableNumber]);

  useEffect(() => {
    fetchTableState();
    const timer = setInterval(fetchTableState, 5000);
    return () => clearInterval(timer);
  }, [fetchTableState]);

  const featuredDish = MENU_ITEMS[0];

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      const catOk = category === "All" || item.category === category;
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, searchQuery]);

  const cartItems = useMemo(() => {
    return MENU_ITEMS.filter((item) => (cart[item.id] || 0) > 0).map((item) => ({
      ...item,
      qty: cart[item.id],
    }));
  }, [cart]);

  const cartCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.qty, 0), [cartItems]);
  const cartSubtotal = useMemo(() => cartItems.reduce((sum, item) => sum + item.qty * item.priceKsh, 0), [cartItems]);
  const activeOrders = useMemo(() => orders.filter((o) => o.status !== "cancelled"), [orders]);
  const unpaidOrders = useMemo(
    () => activeOrders.filter((o) => o.payment_status === "unpaid" || o.payment_status === "requested"),
    [activeOrders]
  );
  const unpaidTotal = useMemo(() => unpaidOrders.reduce((sum, o) => sum + o.subtotal_ksh, 0), [unpaidOrders]);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(20, (prev[id] || 0) + delta));
      const next = { ...prev };
      if (nextQty === 0) delete next[id];
      else next[id] = nextQty;
      return next;
    });
  };

  const openDishDetail = (item: MenuItem) => {
    setSelectedDish(item);
    setDetailQty(1);
    setDetailPrep("Standard");
    setDetailNoOnions(false);
    setDetailServeFirst(false);
  };

  const commitDishDetail = () => {
    if (!selectedDish) return;
    updateQty(selectedDish.id, detailQty);
    const prefs: string[] = [];
    if (detailPrep !== "Standard") prefs.push(detailPrep);
    if (detailNoOnions) prefs.push("No onions/garlic");
    if (detailServeFirst) prefs.push("Serve first");
    if (prefs.length > 0) {
      const line = selectedDish.name + ": " + prefs.join(", ");
      setKitchenNotes((prev) => (prev ? prev + " · " + line : line));
    }
    showToast("Added " + detailQty + "× " + selectedDish.name);
    setSelectedDish(null);
  };

  const handleSendToKitchen = async () => {
    if (cartItems.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/kitchen/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber,
          guestName: guestName.trim() || "Table " + tableNumber + " Guest",
          kitchenNotes: kitchenNotes.trim() || undefined,
          items: cartItems.map((i) => ({ id: i.id, qty: i.qty })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not send order.");
      setCart({});
      setKitchenNotes("");
      setActiveTab("tab");
      showToast("Ticket " + json.order.ticket_code + " sent straight to the kitchen.");
      await fetchTableState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleServiceCall = async (
    callType: "waiter" | "water" | "bill" | "mpesa_pay",
    note?: string
  ) => {
    try {
      const res = await fetch("/api/kitchen/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableNumber, callType, note }),
      });
      if (!res.ok) throw new Error("Could not alert floor staff.");
      const labelMap = {
        waiter: "Waiter alerted — heading to Table " + tableNumber + ".",
        water: "Water refill requested for Table " + tableNumber + ".",
        bill: "Bill requested — your server is bringing the terminal.",
        mpesa_pay: "M-Pesa checkout requested — your server will confirm at the table.",
      };
      showToast(labelMap[callType]);
      await fetchTableState();
    } catch {
      setError("Could not reach the floor team right now. Please try again.");
    }
  };

  const handleRequestBill = async (mode: "mpesa" | "card_cash") => {
    if (requestingBill) return;
    if (mode === "mpesa" && mpesaPhone.trim().length < 9) {
      setError("Enter your M-Pesa phone number (e.g. 0712 345 678) first.");
      return;
    }
    setRequestingBill(true);
    setError(null);
    try {
      const perPerson = Math.ceil(unpaidTotal / Math.max(1, splitCount));
      const splitSuffix = splitCount > 1 ? " (split " + splitCount + " ways · " + formatKsh(perPerson) + " each)" : "";
      const summaryNote =
        mode === "mpesa"
          ? "M-Pesa " + mpesaPhone.trim() + " · " + formatKsh(unpaidTotal) + splitSuffix
          : "Card / Cash bill · " + formatKsh(unpaidTotal) + splitSuffix;

      await Promise.all([
        handleServiceCall(mode === "mpesa" ? "mpesa_pay" : "bill", summaryNote),
        ...unpaidOrders.map((o) =>
          fetch("/api/kitchen/orders/" + o.id, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              payment_status: "requested",
              split_count: splitCount,
              mpesa_phone: mode === "mpesa" ? mpesaPhone.trim() : undefined,
            }),
          })
        ),
      ]);
      await fetchTableState();
    } finally {
      setRequestingBill(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#130E0A] pb-32 text-[#FAF6F0]">
      {/* Warm ambient ember glow (Reference 3 dark glass food app feel) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(245,130,32,0.22),rgba(130,62,18,0.08)_48%,transparent_75%)]"
      />

      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#16100C]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            aria-label="Back to Karura Table"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] text-white/90 no-underline transition-colors hover:border-[#F58220] hover:text-[#F58220]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#F58220]">
              {BRAND.name}
            </p>
            <p className="text-[13px] font-semibold text-white">
              Table {String(tableNumber).padStart(2, "0")} · Live Ordering
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === "menu" ? "tab" : "menu")}
            className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] px-3.5 text-[12px] font-medium text-white transition-colors hover:border-[#F58220]"
          >
            <Receipt className="h-3.5 w-3.5 text-[#F58220]" />
            <span>{activeTab === "menu" ? "Tab" : "Menu"}</span>
            {activeOrders.length > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F58220] px-1 text-[10px] font-bold text-[#140E0A]">
                {activeOrders.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="relative mx-auto max-w-2xl px-4 pt-5">
        {toast && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-2xl border border-[#F58220]/35 bg-[#F58220]/15 px-4 py-3 text-[13px] font-medium text-[#FFD2A6] backdrop-blur-md"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F58220]" />
            <span>{toast}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border border-red-400/35 bg-red-500/15 px-4 py-3 text-[13px] text-red-200"
          >
            {error}
          </div>
        )}

        {activeTab === "menu" ? (
          <>
            {/* Greeting & Bold Two-Line Heading (Reference 3) */}
            <p className="text-[13px] text-white/60">Welcome to Table {String(tableNumber).padStart(2, "0")}</p>
            <h1 className="mt-1 font-sans text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-[38px]">
              Wood-Fire Kitchen
              <span className="block text-[#F58220]">Karen, Nairobi.</span>
            </h1>

            {/* Dark Glass Search Bar (Reference 3) */}
            <div className="relative mt-5">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wood-fire mains, coastal, coffee…"
                className="w-full rounded-full border border-white/[0.12] bg-white/[0.06] py-3 pl-11 pr-4 text-[13.5px] text-white placeholder:text-white/40 outline-none backdrop-blur-xl focus:border-[#F58220]"
              />
            </div>

            {/* Rounded Category Chips (Reference 3) */}
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {MENU_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={"shrink-0 rounded-2xl border px-4 py-2.5 text-[12.5px] font-medium transition-all " + (active ? "border-[#F58220] bg-gradient-to-b from-[#F58220] to-[#D96B14] text-[#16100C] font-semibold shadow-[0_8px_24px_-6px_rgba(245,130,32,0.55)]" : "border-white/[0.1] bg-white/[0.05] text-white/75 backdrop-blur-md hover:border-white/25 hover:text-white")}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Featured Dish Card (Reference 3 signature hero card — real dish, real price, no fake offers) */}
            {category === "All" && !searchQuery.trim() && featuredDish && (
              <div className="mt-5 overflow-hidden rounded-[24px] border border-white/[0.12] bg-gradient-to-r from-[#2A1D14]/90 via-[#221710]/85 to-[#18110C]/90 p-5 shadow-[0_24px_50px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                <div className="grid grid-cols-12 items-center gap-4">
                  <div className="col-span-7">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F58220]/15 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#FFB36B]">
                      <Flame className="h-3 w-3 text-[#F58220]" />
                      Kitchen Signature
                    </span>
                    <h2 className="mt-2.5 font-sans text-[19px] font-semibold leading-[1.2] text-white sm:text-[22px]">
                      {featuredDish.name}
                    </h2>
                    <p className="mt-1.5 text-[14px] font-semibold text-[#F58220]">
                      {formatKsh(featuredDish.priceKsh)}
                    </p>
                    <button
                      type="button"
                      onClick={() => openDishDetail(featuredDish)}
                      className="mt-4 inline-flex min-h-[38px] items-center rounded-full bg-[#F58220] px-5 text-[12.5px] font-semibold text-[#16100C] shadow-[0_8px_22px_-6px_rgba(245,130,32,0.6)] transition-opacity hover:opacity-90"
                    >
                      Order Now
                    </button>
                  </div>
                  <div className="col-span-5">
                    <div className="overflow-hidden rounded-[18px] border border-white/10">
                      <img
                        src={dishImage(featuredDish)}
                        alt={featuredDish.name}
                        className="aspect-square w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section Heading */}
            <div className="mt-6 flex items-center justify-between">
              <h2 className="font-sans text-[17px] font-semibold text-white">
                {category === "All" ? "Popular Now" : category}
              </h2>
              <span className="text-[12px] text-white/45">{filteredMenu.length} items</span>
            </div>

            {/* Dish Cards with Small Orange Add Button (Reference 3) */}
            <div className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {filteredMenu.map((item) => {
                const qty = cart[item.id] || 0;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-[22px] border border-white/[0.1] bg-white/[0.05] p-3 backdrop-blur-xl transition-colors hover:border-[#F58220]/45"
                  >
                    <button
                      type="button"
                      onClick={() => openDishDetail(item)}
                      className="group relative block w-full overflow-hidden rounded-[16px] text-left"
                    >
                      <img
                        src={dishImage(item)}
                        alt={item.name}
                        className="aspect-[4/3.4] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      {item.tags.includes("Signature") && (
                        <span className="absolute left-2 top-2 rounded-full bg-[#16100C]/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#FFB36B] backdrop-blur-md">
                          Signature
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openDishDetail(item)}
                      className="mt-2.5 text-left"
                    >
                      <h3 className="line-clamp-2 text-[13.5px] font-medium leading-[1.3] text-white">
                        {item.name}
                      </h3>
                    </button>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                      <span className="font-sans text-[13.5px] font-semibold text-white">
                        {formatKsh(item.priceKsh)}
                      </span>

                      {qty === 0 ? (
                        <button
                          type="button"
                          aria-label={"Add " + item.name}
                          onClick={() => {
                            updateQty(item.id, 1);
                            showToast("Added " + item.name);
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F58220] text-[#16100C] shadow-[0_6px_16px_-4px_rgba(245,130,32,0.65)] transition-transform active:scale-95"
                        >
                          <Plus className="h-4 w-4" strokeWidth={2.5} />
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1 rounded-xl bg-[#F58220] px-1.5 py-1 text-[#16100C]">
                          <button
                            type="button"
                            aria-label={"Decrease " + item.name}
                            onClick={() => updateQty(item.id, -1)}
                            className="p-0.5"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[16px] text-center text-[12px] font-bold">{qty}</span>
                          <button
                            type="button"
                            aria-label={"Increase " + item.name}
                            onClick={() => updateQty(item.id, 1)}
                            className="p-0.5"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Checkout to Kitchen Card when cart has items */}
            {cartCount > 0 && (
              <div className="mt-6 rounded-[24px] border border-[#F58220]/35 bg-[#1D1510]/95 p-5 shadow-2xl backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-white">
                    Order Tray ({cartCount} {cartCount === 1 ? "item" : "items"})
                  </h3>
                  <span className="text-[16px] font-bold text-[#F58220]">{formatKsh(cartSubtotal)}</span>
                </div>
                <div className="mt-3 space-y-2 border-y border-white/[0.08] py-3">
                  {cartItems.map((i) => (
                    <div key={i.id} className="flex items-center justify-between text-[13px]">
                      <span className="text-white/80">{i.qty}× {i.name}</span>
                      <span className="font-medium text-white">{formatKsh(i.qty * i.priceKsh)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Your name (optional)"
                    className="rounded-xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-[13px] text-white placeholder:text-white/40 outline-none focus:border-[#F58220]"
                  />
                  <input
                    type="text"
                    value={kitchenNotes}
                    onChange={(e) => setKitchenNotes(e.target.value)}
                    placeholder="Kitchen notes / allergies"
                    className="rounded-xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-[13px] text-white placeholder:text-white/40 outline-none focus:border-[#F58220]"
                  />
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSendToKitchen}
                  className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#F58220] px-6 text-[14px] font-semibold text-[#16100C] shadow-[0_10px_28px_-6px_rgba(245,130,32,0.65)] transition-opacity hover:opacity-95 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? "Sending to Kitchen…" : "Send to Kitchen · " + formatKsh(cartSubtotal)}</span>
                </button>
              </div>
            )}
          </>
        ) : (
          /* LIVE TABLE TAB & M-PESA SPLIT BILL */
          <div className="space-y-4">
            <div className="rounded-[24px] border border-white/[0.1] bg-white/[0.05] p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#F58220]">Table {String(tableNumber).padStart(2, "0")} Tab</p>
                  <h2 className="mt-1 text-[22px] font-semibold text-white">
                    {formatKsh(unpaidTotal)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("menu")}
                  className="rounded-full bg-[#F58220] px-4 py-2 text-[12px] font-semibold text-[#16100C]"
                >
                  + Add Dishes
                </button>
              </div>

              {activeOrders.length === 0 ? (
                <p className="mt-4 text-[13.5px] text-white/55">
                  No dishes sent to the kitchen yet. Browse the menu to place your first round.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {activeOrders.map((order) => {
                    const meta = STATUS_META[order.status];
                    return (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-white/[0.09] bg-black/30 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[12px] text-white/75">
                            {order.ticket_code} · {minutesSince(order.created_at)}m ago
                          </span>
                          <span className={"rounded-full border px-2.5 py-0.5 text-[11px] font-medium " + meta.badgeClass}>
                            {meta.label}
                          </span>
                        </div>
                        <ul className="mt-2.5 space-y-1 text-[13px] text-white/80">
                          {order.items.map((it, idx) => (
                            <li key={idx} className="flex justify-between">
                              <span>{it.qty}× {it.name}</span>
                              <span>{formatKsh(it.qty * it.priceKsh)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Floor Requests */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleServiceCall("waiter")}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.05] py-3.5 text-[13px] font-medium text-white backdrop-blur-md hover:border-[#F58220]"
              >
                <BellRing className="h-4 w-4 text-[#F58220]" />
                Call Waiter
              </button>
              <button
                type="button"
                onClick={() => handleServiceCall("water")}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.05] py-3.5 text-[13px] font-medium text-white backdrop-blur-md hover:border-[#F58220]"
              >
                <Droplets className="h-4 w-4 text-[#F58220]" />
                Water Refill
              </button>
            </div>

            {/* M-Pesa / Card Split Bill */}
            {unpaidTotal > 0 && (
              <div className="rounded-[24px] border border-white/[0.1] bg-white/[0.05] p-5 backdrop-blur-xl">
                <h3 className="text-[15px] font-semibold text-white">Settle Table Bill</h3>
                <div className="mt-3 flex items-center justify-between text-[13px] text-white/75">
                  <span>Split between guests</span>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSplitCount((c) => Math.max(1, c - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15"
                    >
                      -
                    </button>
                    <span className="min-w-[20px] text-center font-semibold text-white">{splitCount}</span>
                    <button
                      type="button"
                      onClick={() => setSplitCount((c) => Math.min(12, c + 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15"
                    >
                      +
                    </button>
                  </div>
                </div>
                {splitCount > 1 && (
                  <p className="mt-2 text-[12.5px] text-[#FFB36B]">
                    {formatKsh(Math.ceil(unpaidTotal / splitCount))} per guest
                  </p>
                )}
                <input
                  type="tel"
                  value={mpesaPhone}
                  onChange={(e) => setMpesaPhone(e.target.value)}
                  placeholder="M-Pesa number (e.g. 0712 345 678)"
                  className="mt-3 w-full rounded-xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-[13px] text-white placeholder:text-white/40 outline-none focus:border-[#F58220]"
                />
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={requestingBill}
                    onClick={() => handleRequestBill("mpesa")}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#F58220] px-4 text-[13px] font-semibold text-[#16100C] disabled:opacity-50"
                  >
                    <Smartphone className="h-4 w-4" />
                    M-Pesa Pay
                  </button>
                  <button
                    type="button"
                    disabled={requestingBill}
                    onClick={() => handleRequestBill("card_cash")}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 text-[13px] font-medium text-white disabled:opacity-50"
                  >
                    <Clock className="h-4 w-4" />
                    Card / Cash
                  </button>
                </div>
              </div>
            )}

            {openCalls.length > 0 && (
              <p className="text-center text-[12px] text-white/45">
                {openCalls.length} active floor request{openCalls.length > 1 ? "s" : ""} for Table {tableNumber}
              </p>
            )}
          </div>
        )}
      </main>

      {/* DISH DETAIL MODAL (Reference 3 right phone screen — full photo top, dark glass sheet, options, toggles, large orange Add to Order bar) */}
      {selectedDish && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setSelectedDish(null)}
        >
          <div
            className="relative w-full max-w-[440px] overflow-hidden rounded-t-[30px] border border-white/[0.14] bg-[#19130F] text-white shadow-2xl sm:rounded-[30px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-[240px] w-full">
              <img
                src={dishImage(selectedDish)}
                alt={selectedDish.name}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#19130F] via-transparent to-black/30" />
              <button
                type="button"
                aria-label="Close dish details"
                onClick={() => setSelectedDish(null)}
                className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="-mt-6 relative rounded-t-[28px] border-t border-white/[0.12] bg-[#1C1612]/95 px-5 pb-6 pt-5 backdrop-blur-2xl">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F58220]/20 px-3 py-0.5 text-[11px] font-semibold text-[#FFB36B]">
                  {selectedDish.category}
                </span>
                {selectedDish.tags.map((t) => (
                  <span key={t} className="rounded-full border border-white/12 px-2.5 py-0.5 text-[10.5px] text-white/65">
                    {t}
                  </span>
                ))}
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <h2 className="font-sans text-[22px] font-semibold leading-[1.2] text-white">
                  {selectedDish.name}
                </h2>
                <span className="shrink-0 font-sans text-[19px] font-semibold text-[#F58220]">
                  {formatKsh(selectedDish.priceKsh)}
                </span>
              </div>

              <p className="mt-2.5 text-[13.5px] leading-[1.55] text-white/65">
                {selectedDish.description}
              </p>
              {selectedDish.pairing && (
                <p className="mt-2 text-[12px] text-[#FFB36B]/85">{selectedDish.pairing}</p>
              )}

              {/* Customize Section (Reference 3 pill selector + switches) */}
              <div className="mt-5 border-t border-white/[0.08] pt-4">
                <p className="text-[13px] font-semibold text-white">Customize</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-white/65">Preparation</span>
                  <div className="flex gap-1.5">
                    {PREP_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDetailPrep(lvl)}
                        className={"rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors " + (detailPrep === lvl ? "border-[#F58220] bg-[#F58220]/25 text-[#FFB36B]" : "border-white/12 bg-white/[0.04] text-white/65")}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3.5 space-y-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={detailNoOnions}
                    onClick={() => setDetailNoOnions((v) => !v)}
                    className="flex w-full items-center justify-between text-[13px] text-white/75"
                  >
                    <span>No onions or garlic</span>
                    <span className={"relative inline-flex h-6 w-11 items-center rounded-full transition-colors " + (detailNoOnions ? "bg-[#F58220]" : "bg-white/15")}>
                      <span className={"inline-block h-4 w-4 rounded-full bg-white transition-transform " + (detailNoOnions ? "translate-x-6" : "translate-x-1")} />
                    </span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={detailServeFirst}
                    onClick={() => setDetailServeFirst((v) => !v)}
                    className="flex w-full items-center justify-between text-[13px] text-white/75"
                  >
                    <span>Serve as starter</span>
                    <span className={"relative inline-flex h-6 w-11 items-center rounded-full transition-colors " + (detailServeFirst ? "bg-[#F58220]" : "bg-white/15")}>
                      <span className={"inline-block h-4 w-4 rounded-full bg-white transition-transform " + (detailServeFirst ? "translate-x-6" : "translate-x-1")} />
                    </span>
                  </button>
                </div>
              </div>

              {/* Bottom Quantity Stepper + Large Orange Add to Order Bar (Reference 3) */}
              <div className="mt-6 flex items-center gap-3">
                <div className="inline-flex h-12 items-center gap-3 rounded-full border border-white/15 bg-white/[0.06] px-3.5">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    className="text-white/80 hover:text-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[18px] text-center text-[15px] font-semibold text-white">{detailQty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setDetailQty((q) => Math.min(10, q + 1))}
                    className="text-white/80 hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={commitDishDetail}
                  className="flex h-12 flex-1 items-center justify-between rounded-full bg-[#F58220] px-5 text-[14px] font-semibold text-[#16100C] shadow-[0_10px_28px_-6px_rgba(245,130,32,0.65)] transition-opacity hover:opacity-95"
                >
                  <span>Add to Order</span>
                  <span>{formatKsh(selectedDish.priceKsh * detailQty)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Glass Navigation Bar (Reference 3) */}
      <nav
        aria-label="Table ordering navigation"
        className="fixed bottom-4 left-1/2 z-30 flex w-[min(92vw,420px)] -translate-x-1/2 items-center justify-around rounded-full border border-white/[0.14] bg-[#1D1612]/90 px-3 py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
      >
        <button
          type="button"
          onClick={() => setActiveTab("menu")}
          className={"flex flex-col items-center gap-0.5 text-[11px] font-medium " + (activeTab === "menu" ? "text-[#F58220]" : "text-white/55 hover:text-white")}
        >
          <UtensilsCrossed className="h-4 w-4" />
          <span>Menu</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("tab")}
          className={"relative flex flex-col items-center gap-0.5 text-[11px] font-medium " + (activeTab === "tab" ? "text-[#F58220]" : "text-white/55 hover:text-white")}
        >
          <ShoppingBag className="h-4 w-4" />
          <span>Tab{cartCount > 0 ? " (" + cartCount + ")" : ""}</span>
        </button>
        <button
          type="button"
          onClick={() => handleServiceCall("waiter")}
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-white/55 hover:text-white"
        >
          <BellRing className="h-4 w-4" />
          <span>Waiter</span>
        </button>
        <Link
          href="/kitchen"
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-white/55 no-underline hover:text-white"
        >
          <ChefHat className="h-4 w-4" />
          <span>Kitchen</span>
        </Link>
      </nav>
    </div>
  );
}