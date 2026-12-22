import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Karura Table — Wood-Fire Kitchen, Coffee Bar & Garden Dining in Karen, Nairobi",
  description:
    "An upscale sunlit wood-fire kitchen, Kenyan AA coffee bar, and indigenous garden dining room on Karen Road, Nairobi. Reserve a table on our 3D dining room map or order takeaway & delivery.",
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
