import type { SeatingZone } from "@/lib/supabase";

export type MenuCategory =
  | "All"
  | "Wood-Fire Mains"
  | "Coastal & Starters"
  | "Coffee & Bakery"
  | "Drinks & Pairings";

export type DietaryTag = "GF" | "V" | "Signature";

export interface MenuItem {
  id: string;
  name: string;
  category: Exclude<MenuCategory, "All">;
  priceKsh: number;
  description: string;
  pairing?: string;
  tags: DietaryTag[];
  image?: string;
}

export interface DeliveryZoneOption {
  id: string;
  label: string;
  feeKsh: number;
  eta: string;
}

export interface SeatingZoneInfo {
  id: SeatingZone;
  shortLabel: string;
  capacity: string;
  ambiance: string;
  bestFor: string;
  minGuests: number;
  maxGuests: number;
  accentHex: string;
}

export const BRAND = {
  name: "Karura Table",
  tagline: "Wood-Fire Kitchen, Coffee Bar & Garden Dining",
  address: "Karen Road, off Lang'ata Rd, Nairobi",
  whatsappNumber: "254113196070",
  whatsappDisplay: "+254 113 196 070",
  email: "hello@karuratable.co.ke",
  hours: [
    { service: "Coffee & Bakery", time: "08:00 – 17:00" },
    { service: "Lunch", time: "12:00 – 15:00" },
    { service: "Dinner", time: "18:00 – 22:30" },
  ],
};

export const MENU_CATEGORIES: MenuCategory[] = [
  "All",
  "Wood-Fire Mains",
  "Coastal & Starters",
  "Coffee & Bakery",
  "Drinks & Pairings",
];

export const MENU_ITEMS: MenuItem[] = [
  {
    id: "short-rib",
    name: "Tamarind Wood-Fired Short Rib",
    category: "Wood-Fire Mains",
    priceKsh: 3400,
    description:
      "12-hour acacia-ember prime Kenyan beef short rib glazed with coastal tamarind & charred rosemary, smoked sweet potato purée, pickled shallots.",
    pairing: "Pairs with Stellenbosch Syrah or Smoked Tamarind Old Fashioned",
    tags: ["GF", "Signature"],
    image: "/images/dish-woodfire.webp",
  },
  {
    id: "saffron-pilau",
    name: "Coastal Charred Octopus & Tiger Prawns",
    category: "Coastal & Starters",
    priceKsh: 3200,
    description:
      "Lamu octopus & wild tiger prawns brushed with coconut-lime butter, served over fragrant saffron pilau rice with ripe mango kachumbari.",
    pairing: "Pairs with chilled Stellenbosch Chenin Blanc",
    tags: ["GF", "Signature"],
    image: "/images/dish-coastal.webp",
  },
  {
    id: "kenyan-aa",
    name: "Nyeri AA Single-Origin Pour-Over (Carafe)",
    category: "Coffee & Bakery",
    priceKsh: 950,
    description:
      "Washed high-altitude Nyeri AA beans roasted weekly in Karen. Notes of blackcurrant, bergamot, and dark cane sugar — brewed to order for two.",
    pairing: "Pairs with Warm Cardamom & Acacia Honey Brioche",
    tags: ["V", "GF", "Signature"],
    image: "/images/dish-coffee.webp",
  },
  {
    id: "lamb-rack",
    name: "Ember-Roasted Rift Valley Lamb Rack",
    category: "Wood-Fire Mains",
    priceKsh: 3850,
    description:
      "Herb-crusted highland lamb cooked over olive wood, charred baby leeks, minted green pea emulsion, and roasted garlic jus.",
    pairing: "Pairs with Stellenbosch Cabernet Reserve",
    tags: ["GF", "Signature"],
  },
  {
    id: "smoked-chicken",
    name: "Cedar-Plank Kienyeji Half Chicken",
    category: "Wood-Fire Mains",
    priceKsh: 2450,
    description:
      "Free-range farm chicken brined in wild thyme and lemon, slow-roasted on cedar with hearth-blistered cherry tomatoes and garlic flatbread.",
    pairing: "Pairs with Passionfruit & Hibiscus House Shrub",
    tags: ["Signature"],
  },
  {
    id: "cauliflower-steak",
    name: "Hearth-Charred Cauliflower & Macadamia",
    category: "Wood-Fire Mains",
    priceKsh: 1950,
    description:
      "Whole wood-roasted cauliflower glazed in spiced honey-miso, velvety Rift Valley macadamia cream, crispy curry leaves, and pomegranate.",
    pairing: "Pairs with Stellenbosch Chenin Blanc",
    tags: ["V", "GF"],
  },
  {
    id: "tilapia-crudo",
    name: "Lake Naivasha Tilapia & Citrus Crudo",
    category: "Coastal & Starters",
    priceKsh: 1850,
    description:
      "Line-caught tilapia cured in Meyer lemon and green chilli oil, shaved fennel, crispy cassava threads, and micro-coriander.",
    tags: ["GF"],
  },
  {
    id: "heirloom-salad",
    name: "Charred Avocado & Roasted Heirloom Squash",
    category: "Coastal & Starters",
    priceKsh: 1650,
    description:
      "Karen garden greens, wood-blistered Hass avocado, spiced butternut, toasted pumpkin seeds, and aged balsamic-tamarind vinaigrette.",
    tags: ["V", "GF"],
  },
  {
    id: "swahili-flatbread",
    name: "Coconut & Lime Wood-Oven Flatbread",
    category: "Coastal & Starters",
    priceKsh: 1150,
    description:
      "Blistered sourdough flatbread brushed with roasted garlic, sea salt, whipped smoked eggplant mutabal, and charred lime.",
    tags: ["V"],
  },
  {
    id: "cardamom-brioche",
    name: "Warm Cardamom & Acacia Honey Brioche",
    category: "Coffee & Bakery",
    priceKsh: 750,
    description:
      "Baked fresh every morning at 7:30 AM — laminated brioche infused with freshly ground green cardamom and drizzled with raw highland honey.",
    tags: ["V", "Signature"],
  },
  {
    id: "macadamia-tart",
    name: "Dark Chocolate & Roasted Macadamia Tart",
    category: "Coffee & Bakery",
    priceKsh: 1100,
    description:
      "70% Ugandan single-origin chocolate ganache in a crisp sea-salt crust, crowned with caramelized Kenyan macadamia nuts and espresso cream.",
    tags: ["V"],
  },
  {
    id: "espresso-tonic",
    name: "Karen Garden Espresso Tonic",
    category: "Drinks & Pairings",
    priceKsh: 600,
    description:
      "Double ristretto of Nyeri AA poured over botanical tonic water, expressed orange peel, and a sprig of fresh garden rosemary.",
    tags: ["V", "GF"],
  },
  {
    id: "hibiscus-shrub",
    name: "Passionfruit & Hibiscus House Shrub",
    category: "Drinks & Pairings",
    priceKsh: 650,
    description:
      "Zero-proof cold-infused hibiscus petals, fresh Kenyan passionfruit, ginger root, and sparkling spring water.",
    tags: ["V", "GF"],
  },
  {
    id: "chenin-carafe",
    name: "Stellenbosch Chenin Blanc (500 ml Carafe)",
    category: "Drinks & Pairings",
    priceKsh: 3900,
    description:
      "Crisp, mineral-driven old-vine white with notes of white peach and citrus blossom — curated specifically for our coastal and hearth menu.",
    tags: ["V", "GF"],
  },
  {
    id: "tamarind-old-fashioned",
    name: "Smoked Tamarind Old Fashioned",
    category: "Drinks & Pairings",
    priceKsh: 1450,
    description:
      "Small-batch bourbon stirred with house-reduced coastal tamarind syrup, aromatic bitters, and smoked over acacia wood chips tableside.",
    tags: ["GF", "Signature"],
  },
];

export const DELIVERY_ZONES: DeliveryZoneOption[] = [
  { id: "karen", label: "Karen / Lang'ata", feeKsh: 250, eta: "30 – 45 min" },
  { id: "westlands", label: "Westlands / Kilimani", feeKsh: 350, eta: "45 – 60 min" },
  { id: "pickup", label: "Pickup at Karura Table", feeKsh: 0, eta: "20 – 30 min" },
];

export const SEATING_ZONES: SeatingZoneInfo[] = [
  {
    id: "Garden Terrace",
    shortLabel: "Garden Terrace",
    capacity: "2 – 8 guests per table",
    ambiance: "Open-air cedar pergola framed by indigenous ferns, dappled daylight, and evening lantern warmth.",
    bestFor: "Weekend brunch, sunlit lunches, relaxed evening cocktails",
    minGuests: 1,
    maxGuests: 8,
    accentHex: "#3F523B",
  },
  {
    id: "Main Dining Room",
    shortLabel: "Main Dining Room",
    capacity: "2 – 6 guests per table",
    ambiance: "Limewash plaster walls, warm stoneware, and direct views of our open acacia wood-fire hearth.",
    bestFor: "Date nights, business lunches, full hearth tasting dinners",
    minGuests: 1,
    maxGuests: 6,
    accentHex: "#A34828",
  },
  {
    id: "Private Chef's Table",
    shortLabel: "Private Chef's Table",
    capacity: "8 – 14 guests",
    ambiance: "Candlelit walled walnut dining room with dedicated sommelier service and custom 5-course fire menus.",
    bestFor: "Executive board dinners, milestone birthdays, intimate celebrations",
    minGuests: 6,
    maxGuests: 14,
    accentHex: "#8B5E3C",
  },
];

export const TIME_SLOTS = [
  "09:00",
  "10:30",
  "12:30",
  "13:30",
  "18:30",
  "19:30",
  "20:30",
];

export const PRIVATE_PACKAGES = [
  {
    name: "The Chef's Table Tasting",
    guests: "8 – 14 guests",
    priceLabel: "KSh 6,500 / guest",
    description:
      "Five-course seasonal wood-fire menu served family-style or plated at our candlelit walnut table, with welcome botanical aperitif and Kenyan AA coffee service.",
    highlights: ["Dedicated Chef & Sommelier", "Printed linen menus", "Optional wine pairing (+KSh 3,200/guest)"],
  },
  {
    name: "Garden Pergola Exclusive Buyout",
    guests: "20 – 45 guests",
    priceLabel: "From KSh 145,000",
    description:
      "Full private access to the sunlit cedar terrace for corporate retreats, product launches, and milestone family gatherings under Karen's canopy.",
    highlights: ["Custom hearth & coastal stations", "Acoustic playlist & wireless mic", "Dedicated valet & WhatsApp guest concierge"],
  },
];

export function formatKsh(amount: number): string {
  return `KSh ${amount.toLocaleString("en-KE")}`;
}
