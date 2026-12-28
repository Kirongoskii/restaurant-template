import { notFound } from "next/navigation";
import { TableQrMenu } from "@/components/kitchen/TableQrMenu";

export const metadata = {
  title: "Table QR Menu · Karura Table",
  description: "Scan, order straight to our wood-fire kitchen, and pay right at your table.",
};

export default async function TablePage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  const tableNumber = Number(number);
  if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > 99) {
    notFound();
  }
  return <TableQrMenu tableNumber={tableNumber} />;
}
