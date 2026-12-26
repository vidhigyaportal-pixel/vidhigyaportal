// Static Vidhigya institute facts used as fallbacks when the CMS tables
// (leadership_profiles / leadership_sections) have no row yet.
// Every value comes from the Vidhigya brochures; the source tag in each
// comment points at the brochure page (see the brochure knowledge base,
// vidhigya-lp/knowledge/Vidhigya_Brochures_Agent_Knowledge_Prompt.md).
// Do not add facts that are not in the brochures.

export const instituteFacts = {
  name: "Vidhigya",
  founded: 2014, // VID p2, p4, p5
  inauguratedBy: "Prof. (Dr.) R. Venkata Rao, then Vice-Chancellor, NLSIU Bengaluru", // VID p4
  headOffice: "1st, 2nd & 4th Floor, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.)", // IPM p12, CUET p6, PG p8
  // Bhopal is the corporate office (confirmed by Vidhigya 2026-12-23); address IPM p12, CUET p6.
  corporateOffice: "Plot No. 142, Zone 2, MP Nagar, Behind SBI Bank, Bhopal (M.P.)",
  email: "info@vidhigya.in", // IPM p12, CUET p6, PG p8
  phone: "9039799000", // IPM p12, CUET p6, PG p8
  phoneDisplay: "+91 90397 99000",
  website: "https://www.vidhigya.com",
  centres: ["Indore", "Delhi", "Noida", "Bhopal", "Ranchi", "Bilaspur", "Gwalior", "Prayagraj"], // PG p8
  verticals: ["CLAT & AILET", "CLAT PG / LLM", "IPMAT & management entrance", "CUET"],
};

export type Founder = {
  slug: string;
  name: string;
  honorific: string;
  title: string;
  credentials: string;
  experienceYears: number;
};

// VID p5; CUET p2; PG p3. Experience years confirmed by Vidhigya on 2026-12-23
// (resolves knowledge-base conflict #1; the brochures printed older figures).
export const founders: Founder[] = [
  {
    slug: "baahul-shastri",
    name: "Baahul Shastri",
    honorific: "Sir",
    title: "Founder & Director",
    credentials: "B.A. LL.B, LL.M (Intellectual Property Laws), NLIU Bhopal · UGC NET qualified",
    experienceYears: 16,
  },
  {
    slug: "kritii-shastri",
    name: "Kritii Shastri",
    honorific: "Ma'am",
    title: "Co-Founder",
    credentials: "B.A. LL.B, LL.M (Environmental Laws), HNLU Raipur · UGC NET qualified",
    experienceYears: 13,
  },
  {
    slug: "samip-mohan",
    name: "Samip Mohan",
    honorific: "Sir",
    title: "Co-Founder",
    credentials: "B.A. LL.B, LL.M (Constitutional Laws), NLIU Bhopal",
    experienceYears: 13,
  },
];

export const founderBySlug = (slug: string) => founders.find((f) => f.slug === slug);

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
