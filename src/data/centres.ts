import cityMetro from "@/assets/city-metro.jpg";
import cityHills from "@/assets/city-hills.jpg";
import cityHeritage from "@/assets/city-heritage.jpg";
import cityCoastal from "@/assets/city-coastal.jpg";
import cityTemple from "@/assets/city-temple.webp";
import cityPlains from "@/assets/city-plains.jpg";
import cityEast from "@/assets/city-east.jpg";
import cityTier2 from "@/assets/city-tier2.webp";

export type CenterRegion = "North" | "South" | "East" | "West" | "Central";

export type CenterTheme = "metro" | "hills" | "heritage" | "coastal" | "temple" | "plains" | "east" | "tier2";

export const THEME_IMAGE: Record<CenterTheme, string> = {
  metro: cityMetro,
  hills: cityHills,
  heritage: cityHeritage,
  coastal: cityCoastal,
  temple: cityTemple,
  plains: cityPlains,
  east: cityEast,
  tier2: cityTier2,
};

export type Center = {
  slug: string;
  city: string;
  area?: string;
  state: string;
  region: CenterRegion;
  address: string;
  phone: string;
  isHQ?: boolean;
  /** Bhopal is Vidhigya's corporate office (confirmed by Vidhigya 2026-12-23); Indore is the head office. */
  isCorporateOffice?: boolean;
  established?: number;
  theme: CenterTheme;
  email?: string;
  /** True when address & phone are hand-verified; false when generic placeholder. */
  verified?: boolean;
};

export const PHONE_HQ = "+91 90397 99000";
const PHONE_DEFAULT = PHONE_HQ;

const make = (
  name: string,
  state: string,
  region: CenterRegion,
  theme: CenterTheme,
  opts: {
    area?: string;
    address?: string;
    phone?: string;
    isHQ?: boolean;
    isCorporateOffice?: boolean;
    established?: number;
    email?: string;
    verified?: boolean;
  } = {},
): Center => {
  const slug = name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const [cityRaw, areaRaw] = name.split(" - ").map((s) => s.trim());
  const city = cityRaw;
  const area = opts.area ?? areaRaw;
  return {
    slug,
    city,
    area,
    state,
    region,
    address: opts.address ?? `${area ? area + ", " : ""}${city}, ${state}`,
    phone: opts.phone ?? PHONE_DEFAULT,
    isHQ: opts.isHQ,
    isCorporateOffice: opts.isCorporateOffice,
    established: opts.established,
    theme,
    email: opts.email,
    verified: opts.verified,
  };
};

// Vidhigya centres as printed in the brochures (IPM p12, CUET p6, PG p8).
// Indore = Head Office, Bhopal = Corporate Office, all others = Centre (confirmed by Vidhigya 2026-12-23).
// Gwalior, Bhopal and Bilaspur have alternate addresses in other brochures
// (knowledge-base conflicts #3 and #4) — confirm before treating them as final.
export const CENTERS: Center[] = [
  make("Indore", "Madhya Pradesh", "Central", "heritage", {
    address: "1st, 2nd & 4th Floor, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.)",
    isHQ: true,
    established: 2014,
    email: "info@vidhigya.in",
    verified: true,
  }),
  make("Bhopal", "Madhya Pradesh", "Central", "plains", {
    address: "Plot No. 142, Zone 2, MP Nagar, Behind SBI Bank, Bhopal (M.P.)",
    isCorporateOffice: true,
    verified: true,
  }),
  make("Delhi", "Delhi", "North", "metro", {
    address: "3rd Floor, 640, Westend Marg, Saidulajab, Saket, Opposite Satnam Building, New Delhi",
    verified: true,
  }),
  make("Noida", "Uttar Pradesh", "North", "metro", {
    address: "4th Floor, C-56A, Sector 62, Noida (U.P.)",
    verified: true,
  }),
  make("Ranchi", "Jharkhand", "East", "east", {
    address: "302, Vasundhara Mega Mart, Opposite to Mahi Restaurant, Argora Chowk, Ranchi (Jharkhand)",
    verified: true,
  }),
  make("Bilaspur", "Chhattisgarh", "Central", "tier2", {
    address: "Pareeksha Knowledge Hub, Sen Marg, Mangla Chowk, Bilaspur (Chhattisgarh)",
    verified: true,
  }),
  make("Gwalior", "Madhya Pradesh", "Central", "heritage", {
    address: "90, Panchwati Vastra Nagar, Roshni Ghar Mohalla, Lashkar, Gwalior (M.P.)",
    verified: true,
  }),
  make("Prayagraj", "Uttar Pradesh", "North", "temple", {
    address: "3rd Floor, Milan Kamdhenu Tower, Near Dosa Plaza, Civil Lines, Prayagraj (U.P.)",
    verified: true,
  }),
];

export const findCenter = (slug: string) => CENTERS.find((c) => c.slug === slug);

export const CENTER_COUNT = CENTERS.length;
export const STATE_COUNT = new Set(CENTERS.map((c) => c.state)).size;
