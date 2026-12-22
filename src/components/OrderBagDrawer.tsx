"use client";

import React, { useState, useEffect } from "react";
import { X, Plus, Minus, ShoppingBag, CheckCircle2, ExternalLink } from "lucide-react";
import { BRAND, DELIVERY_ZONES, MENU_ITEMS, formatKsh } from "@/data/menu";
import type { OrderItemPayload } from "@/lib/supabase";

interface OrderBagDrawerProps {
  open: boolean;
  onClose: () => void;
  items: OrderItemPayload[];
  onUpdateQty: (id: string, delta: number) => void;
  onQuickAdd?: (item: OrderItemPayload) => void;
  onClearBag: () => void;
}

const SIGNATURE_QUICK_ADDS = MENU_ITEMS.filter((m) =>
  ["tamarind-short-rib", "coastal-octopus", "nyeri-pour-over"].includes(m.id)
);

export default function OrderBagDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onQuickAdd,
  onClearBag,
}: OrderBagDrawerProps) {
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0].id);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa Till");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    code: string;
    totalKsh: number;
    whatsappText: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setReceipt(null);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selectedZone = DELIVERY_ZONES.find((z) => z.id === zoneId) ?? DELIVERY_ZONES[0];
  const subtotal = items.reduce((s, i) => s + i.priceKsh * i.qty, 0);
  const total = subtotal + selectedZone.feeKsh;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim() || !phone.trim()) {
      setError("Please enter your name and phone number.");
      return;
    }
    if (items.length === 0) {
      setError("Your order bag is empty.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          phone: phone.trim(),
          delivery_zone: selectedZone.label,
          address: address.trim() || (selectedZone.id === "pickup" ? "Karen Road Pickup Counter" : ""),
          items,
          payment_method: paymentMethod,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place order. Please try again.");
      } else {
        setReceipt({
          code: data.order.code,
          totalKsh: data.order.total_ksh,
          whatsappText: data.whatsappText,
        });
        onClearBag();
      }
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/40 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setReceipt(null);
          onClose();
        }
      }}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-hairline bg-[#FAF7F2] shadow-2xl"
        role="dialog"
        aria-label="Takeaway and delivery order bag"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline bg-[#F1EAE0] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-[#A34828]" />
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A34828]">
                Kitchen Direct
              </p>
              <h3 className="font-serif text-xl sm:text-2xl text-[#1C1917]">Takeaway &amp; Delivery Bag</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            aria-label="Close order bag"
            className="flex h-9 w-9 items-center justify-center border border-hairline bg-[#FAF7F2] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        {receipt ? (
          <div className="flex-1 overflow-y-auto px-6 py-8">
            <div className="border border-[#3F523B]/30 bg-[#3F523B]/8 p-6">
              <div className="flex items-center gap-2 text-[#3F523B]">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-mono text-xs uppercase tracking-[0.16em]">
                  Order Sent to Kitchen · {receipt.code}
                </span>
              </div>
              <h4 className="mt-3 font-serif text-2xl text-[#1C1917]">
                Thank you — your order is firing on the hearth.
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                Total: <strong className="font-mono text-[#1C1917]">{formatKsh(receipt.totalKsh)}</strong>. Our kitchen team in Karen has received ticket{" "}
                <strong className="font-mono text-[#1C1917]">{receipt.code}</strong>.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={"https://wa.me/" + BRAND.whatsappNumber + "?text=" + encodeURIComponent(receipt.whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-[#3F523B] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2]"
                >
                  Confirm on WhatsApp
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    onClose();
                  }}
                  className="border border-hairline px-4 py-2.5 text-xs uppercase tracking-[0.14em] text-[#1C1917] cursor-pointer"
                >
                  Back to Menu
                </button>
              </div>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 overflow-y-auto px-6 py-8">
            <p className="font-serif text-2xl text-[#1C1917]">Your takeaway bag is empty</p>
            <p className="mt-1.5 text-sm text-[#57534E]">
              Everything is cooked to order over acacia embers and packed hot for Karen, Westlands, or pickup.
            </p>
            {onQuickAdd && (
              <div className="mt-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A34828] mb-3">
                  Popular from the pass
                </p>
                <div className="divide-y divide-hairline border border-hairline bg-[#F1EAE0]/45">
                  {SIGNATURE_QUICK_ADDS.map((dish) => (
                    <div key={dish.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="font-serif text-base text-[#1C1917]">{dish.name}</p>
                        <p className="font-mono text-xs text-[#A34828]">{formatKsh(dish.priceKsh)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickAdd({ id: dish.id, name: dish.name, priceKsh: dish.priceKsh, qty: 1 })
                        }
                        className="inline-flex items-center gap-1 border border-[#1C1917] bg-[#1C1917] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#FAF7F2] hover:bg-[#A34828] hover:border-[#A34828] transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form id="karura-checkout-form" onSubmit={handleCheckout} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Line items */}
              <div className="divide-y divide-hairline">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                    <div>
                      <p className="font-serif text-lg leading-snug text-[#1C1917]">{item.name}</p>
                      <p className="font-mono text-xs text-[#57534E]">{formatKsh(item.priceKsh)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={"Remove one " + item.name}
                        className="flex h-7 w-7 items-center justify-center border border-hairline bg-[#FAF7F2] text-[#1C1917] hover:border-[#A34828] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label={"Add one " + item.name}
                        className="flex h-7 w-7 items-center justify-center border border-hairline bg-[#FAF7F2] text-[#1C1917] hover:border-[#A34828] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Zone */}
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#57534E] mb-2">
                  Nairobi Delivery Zone
                </p>
                <div className="space-y-1.5">
                  {DELIVERY_ZONES.map((z) => {
                    const active = z.id === zoneId;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setZoneId(z.id)}
                        className={[
                          "flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer",
                          active
                            ? "border-[#A34828] bg-[#A34828]/6 text-[#1C1917]"
                            : "border-hairline bg-[#FAF7F2] text-[#57534E] hover:border-[#1C1917]",
                        ].join(" ")}
                      >
                        <span>
                          <strong className="font-medium text-[#1C1917]">{z.label}</strong>{" "}
                          <span className="text-[#78716C]">({z.eta})</span>
                        </span>
                        <span className="font-mono text-[#A34828]">
                          {z.feeKsh === 0 ? "Free" : formatKsh(z.feeKsh)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Guest Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Grace Njeri"
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Phone / M-Pesa *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+254 7XX XXX XXX"
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              </div>

              {selectedZone.id !== "pickup" && (
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Delivery Address / Gate Instructions
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Estate, road, landmark"
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#A34828] focus:outline-none"
                  >
                    <option value="M-Pesa Till">M-Pesa Till</option>
                    <option value="Card on Delivery">Card on Delivery</option>
                    <option value="Cash on Delivery">Cash on Delivery</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Kitchen Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Allergies, extra glaze…"
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="border border-[#A34828]/40 bg-[#A34828]/10 px-3 py-2 text-xs text-[#86381D]">
                  {error}
                </p>
              )}
            </div>

            {/* Sticky Checkout Footer — always visible on 540px laptop screens */}
            <div className="border-t border-hairline bg-[#F1EAE0] px-5 py-3.5">
              <div className="flex items-center justify-between text-xs text-[#57534E]">
                <span>Subtotal · {selectedZone.feeKsh === 0 ? "Free pickup" : formatKsh(selectedZone.feeKsh) + " delivery"}</span>
                <span className="font-mono text-base font-semibold text-[#1C1917]">{formatKsh(total)}</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="mt-2.5 w-full bg-[#1C1917] py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#FAF7F2] hover:bg-[#A34828] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? "Sending to Kitchen…" : "Place Order · " + formatKsh(total)}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
