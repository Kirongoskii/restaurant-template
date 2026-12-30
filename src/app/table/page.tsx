import Link from "next/link";
import { QrCode, ChefHat, ArrowRight } from "lucide-react";
import { BRAND } from "@/data/menu";

export const metadata = {
  title: "Select Your Table · Karura Table",
  description: "Choose a table number to open the live Table QR ordering menu.",
};

export default function TableDirectoryPage() {
  const tables = Array.from({ length: 12 }, (_, idx) => idx + 1);
  return (
    <div className="min-h-screen bg-[#130E0A] px-4 py-10 text-[#FAF6F0]">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F58220]">
              {BRAND.name} · Table Ordering
            </p>
            <h1 className="mt-1 font-sans text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
              Choose Your Table
            </h1>
          </div>
          <Link
            href="/kitchen"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white no-underline transition-colors hover:border-[#F58220] hover:text-[#F58220]"
          >
            <ChefHat className="h-4 w-4 text-[#F58220]" />
            Kitchen Board
          </Link>
        </div>

        <p className="mt-3 text-sm text-white/60">
          Tap any table to open the live mobile menu, customize dishes, and send tickets straight to the kitchen.
        </p>

        <Link
          href="/table/1"
          className="mt-5 flex items-center justify-between rounded-[22px] border border-[#F58220]/40 bg-gradient-to-r from-[#2A1C12] to-[#1A120D] p-5 text-white no-underline shadow-xl transition-transform hover:scale-[1.01]"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FFB36B]">Quick Preview</p>
            <p className="mt-1 text-lg font-semibold">Open Table 01 Live Menu</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F58220] text-[#16100C]">
            <ArrowRight className="h-5 w-5" />
          </span>
        </Link>

        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {tables.map((num) => (
            <Link
              key={num}
              href={"/table/" + num}
              className="group flex flex-col items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.05] p-5 text-center backdrop-blur-md no-underline transition-all hover:border-[#F58220] hover:bg-white/[0.09]"
            >
              <QrCode className="h-5 w-5 text-[#F58220] transition-transform group-hover:scale-110" />
              <span className="mt-2 font-sans text-lg font-semibold text-white">
                Table {String(num).padStart(2, "0")}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}