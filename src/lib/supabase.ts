import { createClient } from "@supabase/supabase-js";

export type ReservationStatus = "Pending" | "Confirmed" | "Seated" | "Completed" | "Cancelled";
export type OrderStatus = "New" | "Preparing" | "Out for Delivery" | "Delivered" | "Cancelled";
export type SeatingZone = "Garden Terrace" | "Main Dining Room" | "Private Chef's Table";

export interface ReservationRecord {
  id: string;
  code: string;
  guest_name: string;
  phone: string;
  email: string | null;
  reservation_date: string;
  time_slot: string;
  party_size: number;
  zone: SeatingZone;
  occasion: string | null;
  notes: string | null;
  is_private_event: boolean;
  status: ReservationStatus;
  created_at: string;
}

export interface OrderItemPayload {
  id: string;
  name: string;
  qty: number;
  priceKsh: number;
}

export interface OrderRecord {
  id: string;
  code: string;
  customer_name: string;
  phone: string;
  delivery_zone: string;
  address: string | null;
  items: OrderItemPayload[];
  subtotal_ksh: number;
  delivery_fee_ksh: number;
  total_ksh: number;
  payment_method: string;
  notes: string | null;
  status: OrderStatus;
  created_at: string;
}

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://kqktluyctqjbykssnegz.supabase.co";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtxa3RsdXljdHFqYnlrc3NuZWd6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3ODgyOTMsImV4cCI6MjExMzM2NDI5M30.cZOHkiRajcne_wFOiU2Cply3BFVMvtu31xm3vEg7Lak";

export function getSupabaseServerClient() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
