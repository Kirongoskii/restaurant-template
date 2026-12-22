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
} from "lucide-react";
import type {
  OrderRecord,
  OrderStatus,
  ReservationRecord,
  ReservationStatus,
} from "@/lib/supabase";
import { formatKsh } from "@/data/menu";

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
  const csv = [
    headers.join(","),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const val = r[h] == null ? "" : typeof r[h] === "object" ? JSON.stringify(r[h]) : String(r[h]);
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(",")
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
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
  const [resFilter, setResFilter] = useState<string>("All");
  const [orderFilter, setOrderFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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

  const updateReservationStatus = async (id: string, status: ReservationStatus) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/reservations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const updateOrderStatus = async (id: string, status: OrderStatus) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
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
      const statusOk = resFilter === "All" || r.status === resFilter;
      const searchOk =
        !q ||
        r.guest_name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [reservations, resFilter, search]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const statusOk = orderFilter === "All" || o.status === orderFilter;
      const searchOk =
        !q ||
        o.customer_name.toLowerCase().includes(q) ||
        o.code.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.delivery_zone.toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [orders, orderFilter, search]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      <header className="border-b border-hairline bg-[#FAF7F2]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 border border-hairline bg-[#F1EAE0] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:border-[#A34828] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Storefront
            </Link>
            <div>
              <h1 className="font-serif text-2xl text-[#1C1917] leading-none">
                Karura Table · Kitchen &amp; Floor Ops
              </h1>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#3F523B]">
                Live Demo Operations · Supabase Postgres + n8n Intake
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 border border-hairline bg-[#FAF7F2] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="border border-hairline bg-[#F1EAE0]/60 p-4">
            <div className="flex items-center justify-between text-[#A34828]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                Total Reservations
              </span>
              <Calendar className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-3xl font-medium text-[#1C1917]">
              {kpis.totalReservations}
            </p>
          </div>
          <div className="border border-hairline bg-[#F1EAE0]/60 p-4">
            <div className="flex items-center justify-between text-[#3F523B]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                Today&apos;s Covers
              </span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-3xl font-medium text-[#1C1917]">
              {kpis.todaysCovers}
            </p>
          </div>
          <div className="border border-hairline bg-[#F1EAE0]/60 p-4">
            <div className="flex items-center justify-between text-[#A34828]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                Active Orders
              </span>
              <ShoppingBag className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-3xl font-medium text-[#1C1917]">
              {kpis.activeOrders}
            </p>
          </div>
          <div className="border border-hairline bg-[#F1EAE0]/60 p-4">
            <div className="flex items-center justify-between text-[#3F523B]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                Takeaway Revenue
              </span>
              <Wallet className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-medium text-[#1C1917]">
              {formatKsh(kpis.totalRevenue)}
            </p>
          </div>
        </div>

        {/* Tabs & Search Toolbar */}
        <div className="mt-8 flex flex-col justify-between gap-4 border-b border-hairline pb-4 md:flex-row md:items-center">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("reservations")}
              className={`px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                tab === "reservations"
                  ? "bg-[#1C1917] text-[#FAF7F2]"
                  : "border border-hairline bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Reservations ({reservations.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("orders")}
              className={`px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                tab === "orders"
                  ? "bg-[#1C1917] text-[#FAF7F2]"
                  : "border border-hairline bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Takeaway Orders ({orders.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest, code, phone…"
                className="w-56 border border-hairline bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs focus:border-[#A34828] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                tab === "reservations"
                  ? downloadCsv(
                      "karura-reservations.csv",
                      filteredReservations as unknown as Record<string, unknown>[]
                    )
                  : downloadCsv(
                      "karura-orders.csv",
                      filteredOrders as unknown as Record<string, unknown>[]
                    )
              }
              className="inline-flex items-center gap-1.5 border border-hairline bg-[#F1EAE0] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Status filter strip */}
        <div className="mt-4 flex flex-wrap gap-2">
          {tab === "reservations"
            ? ["All", ...RES_STATUSES].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setResFilter(s)}
                  className={`border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] cursor-pointer ${
                    resFilter === s
                      ? "border-[#A34828] bg-[#A34828] text-[#FAF7F2]"
                      : "border-hairline bg-[#FAF7F2] text-[#57534E]"
                  }`}
                >
                  {s}
                </button>
              ))
            : ["All", ...ORDER_STATUSES].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setOrderFilter(s)}
                  className={`border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] cursor-pointer ${
                    orderFilter === s
                      ? "border-[#A34828] bg-[#A34828] text-[#FAF7F2]"
                      : "border-hairline bg-[#FAF7F2] text-[#57534E]"
                  }`}
                >
                  {s}
                </button>
              ))}
        </div>

        {/* Data tables */}
        {tab === "reservations" ? (
          <div className="mt-5 overflow-x-auto border border-hairline bg-[#FAF7F2]">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-hairline bg-[#F1EAE0]/80 font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Guest</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Zone &amp; Party</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(28,25,23,0.1)]">
                {filteredReservations.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F1EAE0]/35">
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#A34828]">
                      {r.code}
                      {r.is_private_event && (
                        <span className="mt-1 block text-[9px] uppercase tracking-wider text-[#3F523B]">
                          Private Event
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#1C1917]">{r.guest_name}</p>
                      <p className="font-mono text-[11px] text-[#57534E]">{r.phone}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#1C1917]">
                      {r.reservation_date} · {r.time_slot}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[#1C1917]">{r.zone}</p>
                      <p className="font-mono text-[11px] text-[#57534E]">{r.party_size} guests</p>
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-xs text-[#57534E]">
                      {r.occasion ? `${r.occasion} — ` : ""}
                      {r.notes || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={r.status}
                        disabled={updatingId === r.id}
                        onChange={(e) =>
                          void updateReservationStatus(r.id, e.target.value as ReservationStatus)
                        }
                        className="border border-hairline bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                      >
                        {RES_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
                {!loading && filteredReservations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#57534E]">
                      No reservations match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto border border-hairline bg-[#FAF7F2]">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-hairline bg-[#F1EAE0]/80 font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Delivery Zone</th>
                  <th className="px-4 py-3">Total (KSh)</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(28,25,23,0.1)]">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F1EAE0]/35">
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#A34828]">
                      {o.code}
                      <span className="mt-1 block text-[10px] text-[#57534E]">
                        {o.payment_method}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#1C1917]">{o.customer_name}</p>
                      <p className="font-mono text-[11px] text-[#57534E]">{o.phone}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-xs text-[#1C1917]">
                      {(o.items ?? []).map((it, idx) => (
                        <div key={idx}>
                          <span className="font-mono text-[#A34828]">{it.qty}×</span> {it.name}
                        </div>
                      ))}
                      {o.notes && (
                        <p className="mt-1 italic text-[#57534E]">Note: {o.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#57534E]">
                      <p className="text-[#1C1917] font-medium">{o.delivery_zone}</p>
                      <p>{o.address || "—"}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#1C1917]">
                      {formatKsh(o.total_ksh)}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={o.status}
                        disabled={updatingId === o.id}
                        onChange={(e) =>
                          void updateOrderStatus(o.id, e.target.value as OrderStatus)
                        }
                        className="border border-hairline bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#1C1917] focus:border-[#A34828] focus:outline-none"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
                {!loading && filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#57534E]">
                      No orders match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
