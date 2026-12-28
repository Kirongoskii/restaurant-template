"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Droplets,
  ExternalLink,
  Flame,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Smartphone,
  Utensils,
  X,
} from "lucide-react";
import { BRAND } from "@/data/menu";
import {
  formatKsh,
  minutesSince,
  type KitchenStatus,
  type ServiceCallRecord,
  type TableOrderRecord,
} from "@/lib/kitchen";

const CALL_LABELS: Record<
  ServiceCallRecord["call_type"],
  { title: string; badgeClass: string; Icon: typeof BellRing }
> = {
  waiter: {
    title: "Call Waiter",
    badgeClass: "bg-[#A34828] text-white",
    Icon: BellRing,
  },
  water: {
    title: "Water Refill",
    badgeClass: "bg-sky-700 text-white",
    Icon: Droplets,
  },
  bill: {
    title: "Bill Requested",
    badgeClass: "bg-[#C9A16B] text-[#14110F]",
    Icon: Receipt,
  },
  mpesa_pay: {
    title: "M-Pesa Pay at Table",
    badgeClass: "bg-[#3F523B] text-white",
    Icon: Smartphone,
  },
};

export function KitchenBoard() {
  const [orders, setOrders] = useState<TableOrderRecord[]>([]);
  const [calls, setCalls] = useState<ServiceCallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showServed, setShowServed] = useState(false);
  const [siteOrigin, setSiteOrigin] = useState("https://restaurant-template-seven-kohl.vercel.app");
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  const fetchBoard = useCallback(async () => {
    try {
      const [ordersRes, callsRes] = await Promise.all([
        fetch("/api/kitchen/orders?includeServed=1", { cache: "no-store" }),
        fetch("/api/kitchen/calls", { cache: "no-store" }),
      ]);
      if (ordersRes.ok) {
        const json = await ordersRes.json();
        setOrders(Array.isArray(json.orders) ? json.orders : []);
      }
      if (callsRes.ok) {
        const json = await callsRes.json();
        setCalls(Array.isArray(json.calls) ? json.calls : []);
      }
      setLastUpdated(
        new Date().toLocaleTimeString("en-KE", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
    const timer = setInterval(fetchBoard, 4000);
    return () => clearInterval(timer);
  }, [fetchBoard]);

  const updateOrder = async (
    id: string,
    patch: { status?: KitchenStatus; payment_status?: TableOrderRecord["payment_status"] }
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/kitchen/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const json = await res.json();
        setOrders((prev) => prev.map((o) => (o.id === id ? json.order : o)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const resolveCall = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/kitchen/calls/${id}`, { method: "PATCH" });
      if (res.ok) {
        setCalls((prev) => prev.filter((c) => c.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const columns = useMemo(() => {
    const newOrders = orders
      .filter((o) => o.status === "new")
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const cookingOrders = orders
      .filter((o) => o.status === "cooking")
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const readyOrders = orders
      .filter((o) => o.status === "ready")
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const servedOrders = orders.filter((o) => o.status === "served");
    return { newOrders, cookingOrders, readyOrders, servedOrders };
  }, [orders]);

  const activeRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "cancelled")
        .reduce((sum, o) => sum + o.subtotal_ksh, 0),
    [orders]
  );

  const renderTicket = (order: TableOrderRecord) => {
    const mins = minutesSince(order.created_at);
    const isUrgent = mins >= 20 && order.status !== "served";
    const isWarm = mins >= 12 && mins < 20 && order.status !== "served";
    const isBusy = busyId === order.id;

    const nextAction =
      order.status === "new"
        ? {
            label: "Start Cooking",
            next: "cooking" as KitchenStatus,
            btnClass: "bg-[#A34828] hover:bg-[#86381D] text-white",
          }
        : order.status === "cooking"
        ? {
            label: "Mark Ready",
            next: "ready" as KitchenStatus,
            btnClass: "bg-[#C9A16B] hover:bg-[#b88f59] text-[#14110F]",
          }
        : order.status === "ready"
        ? {
            label: "Mark Served",
            next: "served" as KitchenStatus,
            btnClass: "bg-[#3F523B] hover:bg-[#4c6347] text-white",
          }
        : null;

    return (
      <article
        key={order.id}
        className={`rounded-2xl border bg-[#1C1815] p-4 transition-all ${
          isUrgent
            ? "border-[#D4724E] ring-1 ring-[#D4724E]/40"
            : "border-[#F6F0E6]/12"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-[#FAF7F2] px-2.5 py-1 font-mono text-sm font-extrabold text-[#14110F]">
                TABLE {String(order.table_number).padStart(2, "0")}
              </span>
              <span className="font-mono text-xs text-[#F6F0E6]/55">
                {order.ticket_code}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#F6F0E6]/75">{order.guest_name}</p>
          </div>

          <div
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-semibold ${
              isUrgent
                ? "bg-[#A34828]/30 text-[#F4A688]"
                : isWarm
                ? "bg-[#C9A16B]/20 text-[#C9A16B]"
                : "bg-[#F6F0E6]/10 text-[#F6F0E6]/80"
            }`}
          >
            <Clock className="h-3 w-3" />
            {mins === 0 ? "Now" : `${mins}m`}
          </div>
        </div>

        {/* Dishes */}
        <ul className="mt-3.5 space-y-2 border-y border-[#F6F0E6]/10 py-3">
          {order.items.map((item, idx) => (
            <li key={`${item.id}-${idx}`} className="flex items-baseline justify-between gap-2">
              <span className="text-[15px] font-medium text-[#FAF7F2]">
                <span className="mr-2 inline-block rounded bg-[#A34828]/25 px-1.5 py-0.5 font-mono text-xs font-bold text-[#F4A688]">
                  {item.qty}×
                </span>
                {item.name}
              </span>
            </li>
          ))}
        </ul>

        {order.kitchen_notes && (
          <div className="mt-3 rounded-xl border border-[#C9A16B]/30 bg-[#C9A16B]/10 px-3 py-2 text-xs text-[#F6E2C4]">
            <strong className="uppercase tracking-wider text-[#C9A16B]">Note: </strong>
            {order.kitchen_notes}
          </div>
        )}

        {/* Payment + Actions */}
        <div className="mt-3.5 flex items-center justify-between text-xs text-[#F6F0E6]/65">
          <span className="font-mono font-semibold text-[#F6F0E6]">
            {formatKsh(order.subtotal_ksh)}
            {order.split_count > 1 ? ` · ÷${order.split_count}` : ""}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              order.payment_status === "paid_mpesa" || order.payment_status === "paid_cash_card"
                ? "bg-emerald-500/20 text-emerald-300"
                : order.payment_status === "requested"
                ? "bg-[#C9A16B]/25 text-[#F6D7A7]"
                : "bg-[#F6F0E6]/10 text-[#F6F0E6]/60"
            }`}
          >
            {order.payment_status === "paid_mpesa"
              ? "Paid · M-Pesa"
              : order.payment_status === "paid_cash_card"
              ? "Paid · Cash/Card"
              : order.payment_status === "requested"
              ? "Bill Requested"
              : "Open Tab"}
          </span>
        </div>

        <div className="mt-3 flex gap-2">
          {nextAction && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => updateOrder(order.id, { status: nextAction.next })}
              className={`flex-1 rounded-xl py-2.5 text-xs font-bold tracking-wide transition-colors disabled:opacity-50 cursor-pointer ${nextAction.btnClass}`}
            >
              {isBusy ? "Updating…" : nextAction.label}
            </button>
          )}
          {order.payment_status !== "paid_mpesa" &&
            order.payment_status !== "paid_cash_card" && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => updateOrder(order.id, { payment_status: "paid_mpesa" })}
                className="rounded-xl border border-[#F6F0E6]/15 bg-[#14110F] px-3 py-2.5 text-xs font-semibold text-[#F6F0E6]/85 hover:border-emerald-400/50 hover:text-emerald-300 transition-colors cursor-pointer"
              >
                Mark Paid
              </button>
            )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#14110F] text-[#F6F0E6]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#F6F0E6]/10 bg-[#14110F]/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A34828] text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-semibold tracking-wide">
                  {BRAND.name} · Live Kitchen Board
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-xs text-[#F6F0E6]/55">
                Auto-syncs every 4s {lastUpdated ? `· Updated ${lastUpdated}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A16B]/40 bg-[#C9A16B]/15 px-3.5 py-2 text-xs font-semibold text-[#F6D7A7] hover:bg-[#C9A16B]/25 transition-colors cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              Table QR Tents
            </button>
            <Link
              href="/table/4"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F6F0E6]/15 bg-[#1C1815] px-3.5 py-2 text-xs font-medium text-[#F6F0E6] hover:border-[#F6F0E6]/35 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#C9A16B]" />
              Preview Table 04
            </Link>
            <button
              type="button"
              onClick={fetchBoard}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F6F0E6]/15 bg-[#1C1815] px-3 py-2 text-xs font-medium text-[#F6F0E6]/80 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 print:hidden">
        {/* Live Floor Service Alerts */}
        {calls.length > 0 && (
          <section className="mb-5 rounded-2xl border border-[#A34828]/50 bg-[#A34828]/12 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F4A688]">
                <BellRing className="h-4 w-4 animate-bounce" />
                Live Floor Alerts ({calls.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {calls.map((call) => {
                const meta = CALL_LABELS[call.call_type];
                const Icon = meta.Icon;
                const mins = minutesSince(call.created_at);
                return (
                  <div
                    key={call.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#F6F0E6]/12 bg-[#1C1815] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#FAF7F2]">
                          TABLE {String(call.table_number).padStart(2, "0")}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {meta.title}
                        </span>
                      </div>
                      {call.note && (
                        <p className="mt-1 truncate text-xs text-[#F6F0E6]/70">{call.note}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-[#F6F0E6]/45">
                        {mins === 0 ? "Just now" : `${mins}m ago`}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === call.id}
                      onClick={() => resolveCall(call.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#14110F] hover:bg-[#C9A16B] transition-colors cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Done
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Quick Stats Row */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#F6F0E6]/10 bg-[#1C1815] p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#F6F0E6]/55">New Tickets</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#F4A688]">
              {columns.newOrders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F6F0E6]/10 bg-[#1C1815] p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#F6F0E6]/55">On The Fire</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#C9A16B]">
              {columns.cookingOrders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F6F0E6]/10 bg-[#1C1815] p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#F6F0E6]/55">Ready to Run</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
              {columns.readyOrders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F6F0E6]/10 bg-[#1C1815] p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#F6F0E6]/55">Table Sales</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#FAF7F2]">
              {formatKsh(activeRevenue)}
            </p>
          </div>
        </div>

        {/* 3-Column Kitchen Kanban */}
        {loading ? (
          <div className="py-20 text-center text-sm text-[#F6F0E6]/60">
            Connecting to kitchen tickets…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Column 1: NEW */}
            <section className="rounded-2xl border border-[#A34828]/30 bg-[#181412] p-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F4A688]">
                  <Flame className="h-4 w-4 text-[#A34828]" />
                  New Orders
                </h2>
                <span className="rounded-full bg-[#A34828]/25 px-2.5 py-0.5 font-mono text-xs font-bold text-[#F4A688]">
                  {columns.newOrders.length}
                </span>
              </div>
              <div className="space-y-3">
                {columns.newOrders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#F6F0E6]/10 py-10 text-center text-xs text-[#F6F0E6]/40">
                    No new tickets waiting
                  </p>
                ) : (
                  columns.newOrders.map(renderTicket)
                )}
              </div>
            </section>

            {/* Column 2: COOKING */}
            <section className="rounded-2xl border border-[#C9A16B]/30 bg-[#181412] p-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C9A16B]">
                  <Utensils className="h-4 w-4 text-[#C9A16B]" />
                  Cooking Now
                </h2>
                <span className="rounded-full bg-[#C9A16B]/20 px-2.5 py-0.5 font-mono text-xs font-bold text-[#C9A16B]">
                  {columns.cookingOrders.length}
                </span>
              </div>
              <div className="space-y-3">
                {columns.cookingOrders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#F6F0E6]/10 py-10 text-center text-xs text-[#F6F0E6]/40">
                    Nothing on the grill right now
                  </p>
                ) : (
                  columns.cookingOrders.map(renderTicket)
                )}
              </div>
            </section>

            {/* Column 3: READY */}
            <section className="rounded-2xl border border-emerald-500/25 bg-[#181412] p-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Ready to Serve
                </h2>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                  {columns.readyOrders.length}
                </span>
              </div>
              <div className="space-y-3">
                {columns.readyOrders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#F6F0E6]/10 py-10 text-center text-xs text-[#F6F0E6]/40">
                    Pass is clear
                  </p>
                ) : (
                  columns.readyOrders.map(renderTicket)
                )}
              </div>
            </section>
          </div>
        )}

        {/* Served Toggle */}
        {columns.servedOrders.length > 0 && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setShowServed((s) => !s)}
              className="text-xs font-semibold text-[#F6F0E6]/65 hover:text-[#C9A16B] transition-colors cursor-pointer"
            >
              {showServed ? "Hide" : "Show"} Served Tickets ({columns.servedOrders.length})
            </button>
            {showServed && (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {columns.servedOrders.slice(0, 9).map(renderTicket)}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Printable Table QR Tents Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-xs print:static print:bg-white print:p-0">
          <div className="mx-auto max-w-4xl rounded-3xl border border-[#F6F0E6]/15 bg-[#FAF7F2] p-6 text-[#1C1917] print:max-w-none print:rounded-none print:border-0 print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C1917]/10 pb-4 print:hidden">
              <div>
                <h2 className="font-serif text-2xl font-semibold">
                  Printable Table QR Tents (Tables 01–12)
                </h2>
                <p className="text-xs text-[#57534E]">
                  Place one card on each table. Guests scan to order straight to this Kitchen Board.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#14110F] px-4 py-2 text-xs font-semibold text-[#F6F0E6] hover:bg-[#A34828] transition-colors cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print QR Cards
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="rounded-full border border-[#1C1917]/15 p-2 text-[#57534E] hover:bg-[#F1EAE0] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((num) => {
                const tableUrl = `${siteOrigin}/table/${num}`;
                const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(
                  tableUrl
                )}`;
                return (
                  <div
                    key={num}
                    className="flex flex-col items-center rounded-2xl border border-[#1C1917]/15 bg-white p-4 text-center break-inside-avoid"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#A34828]">
                      {BRAND.name}
                    </p>
                    <p className="mt-0.5 font-serif text-xl font-semibold">
                      Table {String(num).padStart(2, "0")}
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrSrc}
                      alt={`QR code for Table ${num}`}
                      width={150}
                      height={150}
                      className="mt-2.5 h-[150px] w-[150px] rounded-lg border border-[#1C1917]/10"
                    />
                    <p className="mt-2 text-[11px] text-[#57534E]">
                      Scan to order &amp; pay at table
                    </p>
                    <Link
                      href={`/table/${num}`}
                      className="mt-2 text-[11px] font-semibold text-[#A34828] hover:underline print:hidden"
                    >
                      Open Table {String(num).padStart(2, "0")} →
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
