import Link from "next/link";
import { QrCode, ChefHat } from "lucide-react";
import { BRAND } from "@/data/menu";

export const metadata = {
  title: "Select Your Table · Karura Table",
  description: "Choose a table number to open the live Table QR ordering menu.",
};

export default function TableDirectoryPage() {
  const tables = Array.from({ length: 12 }, (_, idx) => idx + 1);
  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-12 text-[#1C1917]">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#A34828]">
              {BRAND.name} · Table QR Dining
            </p>
            <h1 className="mt-1 font-serif text-4xl font-semibold">Choose Your Table</h1>
          </div>
          <Link
            href="/kitchen"
            className="inline-flex items-center gap-2 rounded-full bg-[#14110F] px-4 py-2 text-xs font-semibold text-[#F6F0E6] hover:bg-[#A34828] transition-colors"
          >
            <ChefHat className="h-4 w-4" />
            Kitchen Board
          </Link>
        </div>

        <p className="mt-3 text-sm text-[#57534E]">
          Tap any table below to preview the exact screen guests see when they scan a table QR tent.
        </p>

        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {tables.map((num) => (
            <Link
              key={num}
              href={`/table/${num}`}
              className="group flex flex-col items-center justify-center rounded-2xl border border-[#1C1917]/12 bg-white p-5 text-center shadow-xs hover:border-[#A34828] hover:shadow-md transition-all"
            >
              <QrCode className="h-5 w-5 text-[#A34828] group-hover:scale-110 transition-transform" />
              <span className="mt-2 font-serif text-2xl font-semibold">
                Table {String(num).padStart(2, "0")}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
