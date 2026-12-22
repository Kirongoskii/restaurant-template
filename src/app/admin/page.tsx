"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  Download,
  Search,
  Calendar,
  ShoppingBag,
  Users,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import { formatKsh } from "@/data/menu";
import type {
  OrderRecord,
  OrderStatus,
  ReservationRecord,
  ReservationStatus,
} from "@/lib/supabase";

const RES_STATUSES: ReservationStatus[] = [
  "Pending",
  "Confirmed",
  "Seated",
  "Completed",
  "Cancelled",
];

const ORDER_STATUSES: OrderStatus[] = [
  "New",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const v = r[h];
          const str = typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? "");
          return '"' + str.replace(/"/g, '""') + '"';
        })
        .join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminOpsPage() {
  const [tab, setTab] = useState<"reservations" | "orders">("reservations");
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [resFilter, setResFilter] = useState<string>("All");
  const [orderFilter, setOrderFilter] = useState<string>("All");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, oRes] = await Promise.all([
        fetch("/api/reservations", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
      ]);
      const [rJson, oJson] = await Promise.all([rRes.json(), oRes.json()]);
      setReservations(rJson.reservations ?? []);
      setOrders(oJson.orders ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateReservationStatus = async (id: string, code: string, status: ReservationStatus) => {
    setUpdatingId(id);
    try {
      const res = await fetch("/api/reservations/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
        showToast("Updated " + code + " → " + status);
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const updateOrderStatus = async (id: string, code: string, status: OrderStatus) => {
    setUpdatingId(id);
    try {
      const res = await fetch("/api/orders/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
        showToast("Updated " + code + " → " + status);
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const kpis = useMemo(() => {
    const todayIso = new Date().toISOString().split("T")[0];
    const todaysCovers = reservations
      .filter((r) => r.reservation_date === todayIso && r.status !== "Cancelled")
      .reduce((s, r) => s + r.party_size, 0);
    const activeOrders = orders.filter(
      (o) => o.status !== "Delivered" && o.status !== "Cancelled"
    ).length;
    const totalRevenue = orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((s, o) => s + o.total_ksh, 0);
    return {
      totalReservations: reservations.length,
      todaysCovers,
      activeOrders,
      totalRevenue,
    };
  }, [reservations, orders]);

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      const matchesStatus = resFilter === "All" || r.status === resFilter;
      const matchesQuery =
        !q ||
        r.guest_name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [reservations, resFilter, search]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesStatus = orderFilter === "All" || o.status === orderFilter;
      const matchesQuery =
        !q ||
        o.customer_name.toLowerCase().includes(q) ||
        o.code.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.delivery_zone.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [orders, orderFilter, search]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Responsive Editorial Ops Header */}
      <header className="border-b border-hairline bg-[#FAF7F2]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start sm:gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 border border-hairline bg-[#F1EAE0] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:border-[#A34828] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Storefront
            </Link>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex sm:hidden items-center gap-1.5 border border-hairline px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:border-[#A34828] transition-colors cursor-pointer"
            >
              <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
              Refresh
            </button>
            <div>
              <h1 className="font-serif text-xl sm:text-2xl text-[#1C1917] leading-tight">
                Karura Table · Kitchen &amp; Floor Ops
              </h1>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                Live Operations · Supabase Postgres + n8n Intake
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="hidden sm:inline-flex items-center gap-1.5 border border-hairline px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:border-[#A34828] transition-colors cursor-pointer"
          >
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Toast feedback */}
        {toast && (
          <div className="mb-4 flex items-center gap-2 border border-[#3F523B]/40 bg-[#3F523B]/10 px-4 py-2.5 font-mono text-xs text-[#3F523B]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{toast}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="border border-hairline bg-[#F1EAE0]/50 p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#A34828]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">Reservations</span>
              <Calendar className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-medium">{kpis.totalReservations}</p>
          </div>
          <div className="border border-hairline bg-[#F1EAE0]/50 p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#3F523B]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">Today&apos;s Covers</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-medium">{kpis.todaysCovers}</p>
          </div>
          <div className="border border-hairline bg-[#F1EAE0]/50 p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#A34828]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">Active Orders</span>
              <ShoppingBag className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-medium">{kpis.activeOrders}</p>
          </div>
          <div className="border border-hairline bg-[#F1EAE0]/50 p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#1C1917]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">Takeaway Rev</span>
              <Wallet className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-xl sm:text-3xl font-medium">{formatKsh(kpis.totalRevenue)}</p>
          </div>
        </div>

        {/* Tabs + Search + Export */}
        <div className="mt-6 flex flex-col gap-3 border-b border-hairline pb-4 md:flex-row md:items-center md:justify-between">
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <button
              type="button"
              onClick={() => setTab("reservations")}
              className={[
                "px-4 py-2.5 font-mono text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer",
                tab === "reservations"
                  ? "bg-[#1C1917] text-[#FAF7F2]"
                  : "border border-hairline text-[#57534E] hover:text-[#1C1917]",
              ].join(" ")}
            >
              Reservations ({reservations.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("orders")}
              className={[
                "px-4 py-2.5 font-mono text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer",
                tab === "orders"
                  ? "bg-[#1C1917] text-[#FAF7F2]"
                  : "border border-hairline text-[#57534E] hover:text-[#1C1917]",
              ].join(" ")}
            >
              Orders ({orders.length})
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest, code, phone…"
                className="w-full sm:w-56 border border-hairline bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs focus:border-[#A34828] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (tab === "reservations") {
                  downloadCsv("karura-reservations.csv", filteredReservations as unknown as Record<string, unknown>[]);
                  showToast("Exported karura-reservations.csv");
                } else {
                  downloadCsv("karura-orders.csv", filteredOrders as unknown as Record<string, unknown>[]);
                  showToast("Exported karura-orders.csv");
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 border border-hairline bg-[#F1EAE0] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Status Filter Strip */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(tab === "reservations" ? ["All", ...RES_STATUSES] : ["All", ...ORDER_STATUSES]).map((s) => {
            const active = (tab === "reservations" ? resFilter : orderFilter) === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => (tab === "reservations" ? setResFilter(s) : setOrderFilter(s))}
                className={[
                  "border px-2.5 py-1 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.12em] cursor-pointer",
                  active
                    ? "border-[#A34828] bg-[#A34828] text-[#FAF7F2]"
                    : "border-hairline bg-[#FAF7F2] text-[#57534E] hover:border-[#1C1917]",
                ].join(" ")}
              >
                {s}
              </button>
            );
          })}
        </div>

        {/* RESERVATIONS VIEW */}
        {tab === "reservations" ? (
          <>
            {/* Mobile Card List (zero horizontal clipping) */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredReservations.length === 0 ? (
                <div className="border border-hairline p-6 text-center text-sm text-[#57534E]">
                  No reservations match this filter.
                </div>
              ) : (
                filteredReservations.map((r) => (
                  <div key={r.id} className="border border-hairline bg-[#FAF7F2] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-medium text-[#A34828]">{r.code}</span>
                        <h3 className="font-serif text-lg text-[#1C1917] leading-snug">{r.guest_name}</h3>
                        <p className="font-mono text-[11px] text-[#57534E]">{r.phone}</p>
                      </div>
                      <select
                        value={r.status}
                        disabled={updatingId === r.id}
                        onChange={(e) => void updateReservationStatus(r.id, r.code, e.target.value as ReservationStatus)}
                        aria-label={"Status for " + r.code}
                        className="border border-hairline bg-[#F1EAE0] px-2.5 py-1.5 text-xs focus:border-[#A34828] focus:outline-none"
                      >
                        {RES_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-hairline pt-2 font-mono text-[11px] text-[#57534E]">
                      <span>{r.reservation_date} · {r.time_slot}</span>
                      <span>{r.zone} · {r.party_size} guests</span>
                    </div>
                    {(r.occasion || r.notes) && (
                      <p className="text-xs leading-relaxed text-[#57534E]">
                        {r.occasion ? r.occasion + (r.notes ? " — " : "") : ""}{r.notes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="mt-5 hidden overflow-x-auto border border-hairline md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-hairline bg-[#F1EAE0] font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Guest</th>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Zone &amp; Party</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredReservations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#57534E]">
                        No reservations match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredReservations.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F1EAE0]/40">
                        <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#A34828] whitespace-nowrap">
                          {r.code}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#1C1917]">{r.guest_name}</p>
                          <p className="font-mono text-[11px] text-[#57534E]">{r.phone}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                          {r.reservation_date} · {r.time_slot}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-[#1C1917]">{r.zone}</p>
                          <p className="font-mono text-[11px] text-[#57534E]">{r.party_size} guests</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#57534E] max-w-xs">
                          {r.occasion ? r.occasion + (r.notes ? " — " : "") : ""}
                          {r.notes || (!r.occasion ? "—" : "")}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={r.status}
                            disabled={updatingId === r.id}
                            onChange={(e) => void updateReservationStatus(r.id, r.code, e.target.value as ReservationStatus)}
                            aria-label={"Status for " + r.code}
                            className="border border-hairline bg-[#FAF7F2] px-2.5 py-1.5 text-xs focus:border-[#A34828] focus:outline-none"
                          >
                            {RES_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* ORDERS VIEW */
          <>
            {/* Mobile Card List */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredOrders.length === 0 ? (
                <div className="border border-hairline p-6 text-center text-sm text-[#57534E]">
                  No takeaway orders match this filter.
                </div>
              ) : (
                filteredOrders.map((o) => (
                  <div key={o.id} className="border border-hairline bg-[#FAF7F2] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-medium text-[#A34828]">{o.code}</span>
                        <h3 className="font-serif text-lg text-[#1C1917] leading-snug">{o.customer_name}</h3>
                        <p className="font-mono text-[11px] text-[#57534E]">{o.phone} · {o.payment_method}</p>
                      </div>
                      <select
                        value={o.status}
                        disabled={updatingId === o.id}
                        onChange={(e) => void updateOrderStatus(o.id, o.code, e.target.value as OrderStatus)}
                        aria-label={"Status for " + o.code}
                        className="border border-hairline bg-[#F1EAE0] px-2.5 py-1.5 text-xs focus:border-[#A34828] focus:outline-none"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <div className="border-t border-hairline pt-2 text-xs space-y-1">
                      {o.items.map((it, idx) => (
                        <p key={idx}>
                          <span className="font-mono text-[#A34828]">{it.qty}×</span> {it.name}
                        </p>
                      ))}
                    </div>
                    <div className="flex items-center justify-between border-t border-hairline pt-2 text-xs">
                      <span className="text-[#57534E]">{o.delivery_zone}</span>
                      <span className="font-mono font-medium text-[#1C1917]">{formatKsh(o.total_ksh)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="mt-5 hidden overflow-x-auto border border-hairline md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-hairline bg-[#F1EAE0] font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Delivery Zone</th>
                    <th className="px-4 py-3">Total (KSh)</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#57534E]">
                        No takeaway orders match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#F1EAE0]/40">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-mono text-xs font-medium text-[#A34828]">{o.code}</p>
                          <p className="font-mono text-[10px] text-[#57534E]">{o.payment_method}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#1C1917]">{o.customer_name}</p>
                          <p className="font-mono text-[11px] text-[#57534E]">{o.phone}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {o.items.map((it, idx) => (
                            <p key={idx}>
                              <span className="font-mono text-[#A34828]">{it.qty}×</span> {it.name}
                            </p>
                          ))}
                          {o.notes && <p className="mt-1 italic text-[#57534E]">Note: {o.notes}</p>}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="text-[#1C1917]">{o.delivery_zone}</p>
                          {o.address && <p className="text-[#57534E]">{o.address}</p>}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-medium whitespace-nowrap">
                          {formatKsh(o.total_ksh)}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={o.status}
                            disabled={updatingId === o.id}
                            onChange={(e) => void updateOrderStatus(o.id, o.code, e.target.value as OrderStatus)}
                            aria-label={"Status for " + o.code}
                            className="border border-hairline bg-[#FAF7F2] px-2.5 py-1.5 text-xs focus:border-[#A34828] focus:outline-none"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
