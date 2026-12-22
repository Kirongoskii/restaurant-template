"use client";

import React, { useState } from "react";
import { X, Plus, Minus, ShoppingBag, CheckCircle2, ExternalLink } from "lucide-react";
import { BRAND, DELIVERY_ZONES, formatKsh } from "@/data/menu";
import type { OrderItemPayload } from "@/lib/supabase";

interface OrderBagDrawerProps {
  open: boolean;
  onClose: () => void;
  items: OrderItemPayload[];
  onUpdateQty: (id: string, delta: number) => void;
  onClearBag: () => void;
}

export default function OrderBagDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/40 backdrop-blur-[2px]">
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-hairline bg-[#FAF7F2] shadow-2xl"
        role="dialog"
        aria-label="Takeaway and delivery order bag"
      >
        <div className="flex items-center justify-between border-b border-hairline bg-[#F1EAE0] px-6 py-4">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-[#A34828]" />
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A34828]">
                Kitchen Direct
              </p>
              <h3 className="font-serif text-2xl text-[#1C1917]">Takeaway &amp; Delivery Bag</h3>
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

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {receipt ? (
            <div className="border border-[#3F523B]/30 bg-[#F1EAE0]/70 p-6">
              <div className="flex items-center gap-2.5 text-[#3F523B]">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-mono text-xs uppercase tracking-[0.18em]">
                  Order Received by Kitchen
                </span>
              </div>
              <p className="mt-3 font-serif text-3xl text-[#1C1917]">
                Order <span className="font-mono text-2xl text-[#A34828]">{receipt.code}</span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                Your order ({formatKsh(receipt.totalKsh)}) has been logged to our Karen kitchen queue. Tap below to share instant confirmation on WhatsApp.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={`https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(receipt.whatsappText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#3F523B] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2] hover:bg-[#2F3F2C] transition-colors"
                >
                  <span>Confirm on WhatsApp</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    onClose();
                  }}
                  className="border border-hairline bg-[#FAF7F2] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                >
                  Back to Menu
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-serif text-2xl text-[#1C1917]">Your bag is currently empty</p>
              <p className="mt-2 text-sm text-[#57534E]">
                Add wood-fire mains, coastal starters, or freshly roasted Nyeri AA coffee from the menu.
              </p>
            </div>
          ) : (
            <form onSubmit={handleCheckout} className="space-y-6">
              {/* Items list */}
              <div className="divide-y divide-[rgba(28,25,23,0.12)] border-y border-hairline">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <p className="font-serif text-lg text-[#1C1917] truncate">{item.name}</p>
                      <p className="font-mono text-xs text-[#57534E]">
                        {formatKsh(item.priceKsh)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={`Remove one ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center border border-hairline bg-[#FAF7F2] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-sm">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label={`Add one ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center border border-hairline bg-[#FAF7F2] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery zone selector */}
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-[0.16em] text-[#57534E] mb-2">
                  Nairobi Delivery Zone
                </label>
                <div className="space-y-2">
                  {DELIVERY_ZONES.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setZoneId(z.id)}
                      className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                        zoneId === z.id
                          ? "border-[#A34828] bg-[#F1EAE0]"
                          : "border-hairline bg-[#FAF7F2] hover:bg-[#F1EAE0]/50"
                      }`}
                    >
                      <div>
                        <span className="font-medium text-[#1C1917]">{z.label}</span>
                        <span className="ml-2 text-xs text-[#57534E]">({z.eta})</span>
                      </div>
                      <span className="font-mono text-xs text-[#A34828]">
                        {z.feeKsh === 0 ? "Free" : formatKsh(z.feeKsh)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Guest details */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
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
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              </div>

              {selectedZone.id !== "pickup" && (
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Delivery Address / Estate
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Office, Road, Estate"
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] mb-1">
                    Payment Preference
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                  >
                    <option value="M-Pesa Till">M-Pesa Till</option>
                    <option value="Pay on Delivery">Pay on Delivery</option>
                    <option value="Pay on Pickup">Pay on Pickup</option>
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
                    placeholder="Allergies, gate code…"
                    className="w-full border border-hairline bg-[#FAF7F2] px-3 py-2.5 text-sm focus:border-[#A34828] focus:outline-none"
                  />
                </div>
              </div>

              {/* Totals */}
              <div className="space-y-1.5 border-t border-hairline pt-4 text-sm">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatKsh(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>{selectedZone.label}</span>
                  <span className="font-mono">
                    {selectedZone.feeKsh === 0 ? "Free" : formatKsh(selectedZone.feeKsh)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-hairline pt-2.5 text-base font-medium text-[#1C1917]">
                  <span>Total</span>
                  <span className="font-mono text-[#A34828]">{formatKsh(total)}</span>
                </div>
              </div>

              {error && <p className="text-xs text-[#A34828]">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#1C1917] py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#FAF7F2] hover:bg-[#A34828] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? "Sending to Kitchen…" : `Place Order · ${formatKsh(total)}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
