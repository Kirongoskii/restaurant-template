"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Droplets,
  Flame,
  Minus,
  Plus,
  Receipt,
  Send,
  Smartphone,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { BRAND, MENU_CATEGORIES, MENU_ITEMS, type MenuCategory } from "@/data/menu";
import {
  formatKsh,
  minutesSince,
  type KitchenStatus,
  type ServiceCallRecord,
  type TableOrderRecord,
} from "@/lib/kitchen";

const STATUS_META: Record<
  KitchenStatus,
  { label: string; step: number; badgeClass: string }
> = {
  new: {
    label: "Sent to Kitchen",
    step: 1,
    badgeClass: "bg-[#A34828]/15 text-[#A34828] border-[#A34828]/30",
  },
  cooking: {
    label: "Cooking Now",
    step: 2,
    badgeClass: "bg-[#C9A16B]/20 text-[#8B642A] border-[#C9A16B]/40",
  },
  ready: {
    label: "Ready — On Its Way",
    step: 3,
    badgeClass: "bg-[#3F523B]/15 text-[#3F523B] border-[#3F523B]/35",
  },
  served: {
    label: "Served",
    step: 4,
    badgeClass: "bg-[#1C1917]/10 text-[#57534E] border-[#1C1917]/15",
  },
  cancelled: {
    label: "Cancelled",
    step: 0,
    badgeClass: "bg-red-500/10 text-red-700 border-red-500/20",
  },
};

export function TableQrMenu({ tableNumber }: { tableNumber: number }) {
  const [activeTab, setActiveTab] = useState<"menu" | "tab">("menu");
  const [category, setCategory] = useState<MenuCategory>("All");
  const [cart, setCart] = useState<Record<string, number>>({});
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
    }, 4000);
  }, []);

  const fetchTableState = useCallback(async () => {
    try {
      const [ordersRes, callsRes] = await Promise.all([
        fetch(`/api/kitchen/orders?table=${tableNumber}`, { cache: "no-store" }),
        fetch(`/api/kitchen/calls?table=${tableNumber}`, { cache: "no-store" }),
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

  const filteredMenu = useMemo(() => {
    if (category === "All") return MENU_ITEMS;
    return MENU_ITEMS.filter((item) => item.category === category);
  }, [category]);

  const cartItems = useMemo(() => {
    return MENU_ITEMS.filter((item) => (cart[item.id] || 0) > 0).map((item) => ({
      ...item,
      qty: cart[item.id],
    }));
  }, [cart]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty * item.priceKsh, 0),
    [cartItems]
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== "cancelled"),
    [orders]
  );

  const unpaidOrders = useMemo(
    () =>
      activeOrders.filter(
        (o) => o.payment_status === "unpaid" || o.payment_status === "requested"
      ),
    [activeOrders]
  );

  const unpaidTotal = useMemo(
    () => unpaidOrders.reduce((sum, o) => sum + o.subtotal_ksh, 0),
    [unpaidOrders]
  );

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(20, (prev[id] || 0) + delta));
      const next = { ...prev };
      if (nextQty === 0) delete next[id];
      else next[id] = nextQty;
      return next;
    });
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
          guestName: guestName.trim() || `Table ${tableNumber} Guest`,
          kitchenNotes: kitchenNotes.trim() || undefined,
          items: cartItems.map((i) => ({ id: i.id, qty: i.qty })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not send order.");

      setCart({});
      setKitchenNotes("");
      setActiveTab("tab");
      showToast(`Ticket ${json.order.ticket_code} sent straight to the kitchen.`);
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
        waiter: "Waiter alerted — someone is heading to your table.",
        water: "Water refill requested for your table.",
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
      const summaryNote =
        mode === "mpesa"
          ? `M-Pesa ${mpesaPhone.trim()} · ${formatKsh(unpaidTotal)}${
              splitCount > 1 ? ` (split ${splitCount} ways · ${formatKsh(perPerson)} each)` : ""
            }`
          : `Card / Cash bill · ${formatKsh(unpaidTotal)}${
              splitCount > 1 ? ` (split ${splitCount} ways · ${formatKsh(perPerson)} each)` : ""
            }`;

      await Promise.all([
        handleServiceCall(mode === "mpesa" ? "mpesa_pay" : "bill", summaryNote),
        ...unpaidOrders.map((o) =>
          fetch(`/api/kitchen/orders/${o.id}`, {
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
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pb-32">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1C1917]/10 bg-[#14110F] text-[#F6F0E6]">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div>
            <Link
              href="/"
              className="font-serif text-xl tracking-wide text-[#F6F0E6] hover:text-[#C9A16B] transition-colors"
            >
              {BRAND.name}
            </Link>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-[#C9A16B]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Table {String(tableNumber).padStart(2, "0")} · Live QR Dining</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleServiceCall("water", "Fresh water refill")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F6F0E6]/15 bg-[#1C1815] px-3 py-1.5 text-xs font-medium text-[#F6F0E6] hover:border-[#C9A16B]/50 transition-colors cursor-pointer"
            >
              <Droplets className="h-3.5 w-3.5 text-[#C9A16B]" />
              <span className="hidden sm:inline">Water</span>
            </button>
            <button
              type="button"
              onClick={() => handleServiceCall("waiter", "Guest requested assistance")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A34828] px-3.5 py-1.5 text-xs font-medium text-[#F6F0E6] hover:bg-[#86381D] transition-colors cursor-pointer"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Call Waiter</span>
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mx-auto flex max-w-2xl gap-2 px-4 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("menu")}
            className={`flex-1 rounded-full py-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
              activeTab === "menu"
                ? "bg-[#FAF7F2] text-[#14110F]"
                : "bg-[#1C1815] text-[#F6F0E6]/75 hover:text-[#F6F0E6]"
            }`}
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Order Menu
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tab")}
            className={`flex-1 rounded-full py-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
              activeTab === "tab"
                ? "bg-[#FAF7F2] text-[#14110F]"
                : "bg-[#1C1815] text-[#F6F0E6]/75 hover:text-[#F6F0E6]"
            }`}
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" />
              Table Tab &amp; Status
              {activeOrders.length > 0 && (
                <span className="rounded-full bg-[#A34828] px-1.5 py-0.5 text-[10px] text-white">
                  {activeOrders.length}
                </span>
              )}
            </span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-5">
        {toast && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[#3F523B]/25 bg-[#3F523B]/10 px-4 py-3 text-sm text-[#2B3A28]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3F523B]" />
            <span>{toast}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {openCalls.length > 0 && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#C9A16B]/40 bg-[#F1EAE0] px-4 py-2.5 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-2 font-medium text-[#1C1917]">
              <Sparkles className="h-3.5 w-3.5 text-[#A34828]" />
              Floor team notified ({openCalls[0].call_type.replace("_", " ")}) ·{" "}
              {minutesSince(openCalls[0].created_at) === 0
                ? "just now"
                : `${minutesSince(openCalls[0].created_at)}m ago`}
            </span>
            <span className="text-[11px] text-[#3F523B] font-semibold">Live</span>
          </div>
        )}

        {activeTab === "menu" ? (
          <>
            {/* Category Pills */}
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {MENU_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    category === cat
                      ? "bg-[#14110F] text-[#F6F0E6]"
                      : "border border-[#1C1917]/12 bg-white text-[#57534E] hover:border-[#1C1917]/30"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Menu List */}
            <div className="space-y-3">
              {filteredMenu.map((item) => {
                const qty = cart[item.id] || 0;
                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 transition-all ${
                      qty > 0
                        ? "border-[#A34828]/45 bg-white shadow-sm"
                        : "border-[#1C1917]/10 bg-white/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                            {item.name}
                          </h2>
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                                tag === "Signature"
                                  ? "bg-[#A34828]/12 text-[#A34828]"
                                  : "bg-[#F1EAE0] text-[#57534E]"
                              }`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                          {item.description}
                        </p>
                        {item.pairing && (
                          <p className="mt-1.5 text-[11px] italic text-[#8B642A]">
                            Pairs well with: {item.pairing}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2.5 shrink-0">
                        <span className="font-mono text-sm font-semibold text-[#1C1917]">
                          {formatKsh(item.priceKsh)}
                        </span>

                        {qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, 1)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#14110F] px-3.5 py-1.5 text-xs font-medium text-[#F6F0E6] hover:bg-[#A34828] transition-colors cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-2 rounded-full border border-[#A34828]/30 bg-[#FAF7F2] px-1.5 py-1">
                            <button
                              type="button"
                              aria-label={`Remove one ${item.name}`}
                              onClick={() => updateQty(item.id, -1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#1C1917] shadow-xs hover:bg-[#F1EAE0] cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-4 text-center font-mono text-xs font-bold text-[#A34828]">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Add one ${item.name}`}
                              onClick={() => updateQty(item.id, 1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-[#A34828] text-white hover:bg-[#86381D] cursor-pointer"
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

            {/* Optional Kitchen Note Card when cart has items */}
            {cartCount > 0 && (
              <div className="mt-5 rounded-2xl border border-[#1C1917]/12 bg-[#F1EAE0]/70 p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                  Kitchen Instructions (Optional)
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Your first name (optional)"
                    className="rounded-xl border border-[#1C1917]/15 bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#57534E]/60 focus:border-[#A34828] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={kitchenNotes}
                    onChange={(e) => setKitchenNotes(e.target.value)}
                    placeholder="e.g. medium rare, no onions, extra pilipili"
                    className="rounded-xl border border-[#1C1917]/15 bg-white px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#57534E]/60 focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-5">
            {/* Live Tickets */}
            {activeOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#1C1917]/20 bg-white/70 p-8 text-center">
                <ChefHat className="mx-auto h-8 w-8 text-[#A34828]/70" />
                <h2 className="mt-3 font-serif text-2xl text-[#1C1917]">
                  Nothing sent from Table {tableNumber} yet
                </h2>
                <p className="mt-1 text-sm text-[#57534E]">
                  Pick your dishes from the menu and they will appear straight on our kitchen screen.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("menu")}
                  className="mt-4 rounded-full bg-[#14110F] px-5 py-2.5 text-xs font-semibold text-[#F6F0E6] hover:bg-[#A34828] transition-colors cursor-pointer"
                >
                  Browse Menu
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {activeOrders.map((order) => {
                  const meta = STATUS_META[order.status] || STATUS_META.new;
                  const mins = minutesSince(order.created_at);
                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-[#1C1917]/12 bg-white p-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-semibold text-[#57534E]">
                            {order.ticket_code}
                          </span>
                          <span className="mx-2 text-[#1C1917]/25">·</span>
                          <span className="inline-flex items-center gap-1 text-xs text-[#57534E]">
                            <Clock className="h-3 w-3" />
                            {mins === 0 ? "Just sent" : `${mins}m ago`}
                          </span>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      {/* 4-step live kitchen bar */}
                      <div className="mt-3 grid grid-cols-4 gap-1.5">
                        {["Sent", "Cooking", "Ready", "Served"].map((label, idx) => {
                          const active = meta.step >= idx + 1;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full ${
                                  active ? "bg-[#A34828]" : "bg-[#F1EAE0]"
                                }`}
                              />
                              <p
                                className={`text-[10px] ${
                                  active ? "font-semibold text-[#1C1917]" : "text-[#57534E]/60"
                                }`}
                              >
                                {label}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      <ul className="mt-3 divide-y divide-[#1C1917]/8 text-sm">
                        {order.items.map((line, i) => (
                          <li key={`${line.id}-${i}`} className="flex justify-between py-1.5">
                            <span>
                              <strong className="font-mono text-[#A34828]">{line.qty}×</strong>{" "}
                              {line.name}
                            </span>
                            <span className="font-mono text-xs text-[#57534E]">
                              {formatKsh(line.qty * line.priceKsh)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.kitchen_notes && (
                        <p className="mt-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs text-[#57534E]">
                          Note: {order.kitchen_notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Split & Pay Bill Card */}
            {unpaidTotal > 0 && (
              <div className="rounded-2xl border border-[#1C1917]/15 bg-[#14110F] p-5 text-[#F6F0E6]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-[#C9A16B]">
                      Table {String(tableNumber).padStart(2, "0")} Open Bill
                    </p>
                    <p className="mt-1 font-serif text-3xl font-semibold">
                      {formatKsh(unpaidTotal)}
                    </p>
                  </div>

                  {/* Split Stepper */}
                  <div className="rounded-xl border border-[#F6F0E6]/15 bg-[#1C1815] px-3 py-2 text-right">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#F6F0E6]/70">
                      <Users className="h-3 w-3 text-[#C9A16B]" />
                      Split bill
                    </span>
                    <div className="mt-1 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSplitCount((c) => Math.max(1, c - 1))}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF7F2]/10 text-white hover:bg-[#FAF7F2]/20 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="font-mono text-sm font-bold">{splitCount}</span>
                      <button
                        type="button"
                        onClick={() => setSplitCount((c) => Math.min(8, c + 1))}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF7F2]/10 text-white hover:bg-[#FAF7F2]/20 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    {splitCount > 1 && (
                      <p className="mt-1 font-mono text-[11px] text-[#C9A16B]">
                        {formatKsh(Math.ceil(unpaidTotal / splitCount))} / person
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="tel"
                      value={mpesaPhone}
                      onChange={(e) => setMpesaPhone(e.target.value)}
                      placeholder="M-Pesa number (07XX XXX XXX)"
                      className="flex-1 rounded-xl border border-[#F6F0E6]/15 bg-[#1C1815] px-3.5 py-2.5 text-sm text-[#F6F0E6] placeholder:text-[#F6F0E6]/45 focus:border-[#C9A16B] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={requestingBill}
                      onClick={() => handleRequestBill("mpesa")}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3F523B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4e6649] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Smartphone className="h-4 w-4" />
                      Pay via M-Pesa
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={requestingBill}
                    onClick={() => handleRequestBill("card_cash")}
                    className="w-full rounded-xl border border-[#F6F0E6]/20 bg-transparent py-2.5 text-xs font-medium text-[#F6F0E6]/90 hover:bg-[#F6F0E6]/10 transition-colors cursor-pointer"
                  >
                    Request Card Terminal or Cash Bill
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Sticky Send-to-Kitchen Bar */}
      {activeTab === "menu" && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#1C1917]/12 bg-[#14110F]/95 px-4 py-3.5 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
            <div className="text-[#F6F0E6]">
              <p className="text-xs text-[#C9A16B]">
                {cartCount} {cartCount === 1 ? "dish" : "dishes"} for Table {tableNumber}
              </p>
              <p className="font-mono text-base font-bold">{formatKsh(cartSubtotal)}</p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSendToKitchen}
              className="inline-flex items-center gap-2 rounded-full bg-[#A34828] px-6 py-3 text-sm font-semibold text-[#F6F0E6] shadow-lg hover:bg-[#86381D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Flame className="h-4 w-4 animate-pulse" />
                  Sending…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send to Kitchen
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
