import type { Metadata } from "next";
import { Cormorant_Garamond, Source_Serif_4, Libre_Franklin } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = Libre_Franklin({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Wood-fire dining & coffee in Karen, Nairobi | Karura Table",
  description:
    "An upscale sunlit wood-fire kitchen, Kenyan AA coffee bar, and indigenous garden dining room on Karen Road, Nairobi. Choose your dining room and reserve a table or order takeaway & delivery.",
  openGraph: {
    title: "Karura Table — Karen, Nairobi",
    description:
      "Wood-fire Kenyan cuisine, single-origin Nyeri AA coffee bar, and private chef's table in Karen, Nairobi.",
    type: "website",
    locale: "en_KE",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-[#FAF7F2] text-[#1C1917] antialiased selection:bg-[#A34828]/15 selection:text-[#1C1917]">
        {children}
      </body>
    </html>
  );
}
