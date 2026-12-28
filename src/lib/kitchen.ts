export type KitchenStatus = "new" | "cooking" | "ready" | "served" | "cancelled";
export type TablePaymentStatus = "unpaid" | "requested" | "paid_mpesa" | "paid_cash_card";
export type ServiceCallType = "waiter" | "water" | "bill" | "mpesa_pay";

export interface TableOrderItem {
  id: string;
  name: string;
  qty: number;
  priceKsh: number;
}

export interface TableOrderRecord {
  id: string;
  ticket_code: string;
  table_number: number;
  guest_name: string;
  items: TableOrderItem[];
  subtotal_ksh: number;
  status: KitchenStatus;
  payment_status: TablePaymentStatus;
  mpesa_phone: string | null;
  split_count: number;
  kitchen_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceCallRecord {
  id: string;
  table_number: number;
  call_type: ServiceCallType;
  note: string | null;
  status: "open" | "resolved";
  created_at: string;
  resolved_at: string | null;
}

export function formatKsh(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

export function minutesSince(isoDate: string): number {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

export function makeTicketCode(tableNumber: number): string {
  const padded = String(tableNumber).padStart(2, "0");
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `KT-T${padded}-${suffix}`;
}
